import { NextResponse } from "next/server";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const BUCKET = "production-files";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ orderId: string }> },
) {
  try {
    const { orderId } = await params;

    // Validate the order ID before querying.
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        orderId,
      )
    ) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }

    // Uses the current user's authenticated session.
    const supabase = await createServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    // Database checks ownership/role AND an approved proof.
    const { data: allowed, error: gateError } = await supabase.rpc(
      "can_download_production_file",
      { p_order_id: orderId },
    );

    if (gateError) {
      console.error("Production gate check failed:", gateError.message);
      return NextResponse.json(
        { error: "Could not verify production approval" },
        { status: 500 },
      );
    }

    if (allowed !== true) {
      return NextResponse.json(
        { error: "Production download requires an approved proof" },
        { status: 403 },
      );
    }

    // Service-role client is used only on the server, after authorization.
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

    if (!serviceKey || !supabaseUrl) {
      return NextResponse.json(
        { error: "Server storage configuration is missing" },
        { status: 500 },
      );
    }

    const adminSupabase = createClient(supabaseUrl, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data: file, error: fileError } = await adminSupabase
      .from("order_production_files")
      .select("file_path, file_name")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fileError) {
      console.error("Production file lookup failed:", fileError.message);
      return NextResponse.json(
        { error: "Could not retrieve production file" },
        { status: 500 },
      );
    }

    if (!file) {
      return NextResponse.json(
        { error: "Production file has not been generated yet" },
        { status: 404 },
      );
    }

    const { data: signedFile, error: signedUrlError } =
      await adminSupabase.storage
        .from(BUCKET)
        .createSignedUrl(file.file_path, 60, {
          download: file.file_name,
        });

    if (signedUrlError || !signedFile?.signedUrl) {
      console.error("Signed URL creation failed:", signedUrlError?.message);
      return NextResponse.json(
        { error: "Could not create a secure download link" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      downloadUrl: signedFile.signedUrl,
      expiresIn: 60,
    });
  } catch (error) {
    console.error("Production download error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
