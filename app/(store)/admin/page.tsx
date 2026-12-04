import Link from "next/link";
import {
  LayoutDashboard,
  FileCheck2,
  ShoppingBag,
  MessageSquareText,
  Users,
  ArrowUpRight,
  ShieldCheck,
} from "lucide-react";

const adminModules = [
  {
    title: "Proof Management",
    description: "Upload artwork proofs and review customer feedback.",
    href: "/admin/proofs",
    icon: FileCheck2,
    action: "Manage proofs",
  },
  {
    title: "Orders",
    description: "Review customer orders and track their status.",
    href: "/admin/orders",
    icon: ShoppingBag,
    action: "View orders",
  },
  {
    title: "Revision Requests",
    description: "Review and manage requested proof changes.",
    href: "/admin/revisions",
    icon: MessageSquareText,
    action: "View requests",
  },
  {
    title: "Customers",
    description: "View customer accounts and their activity.",
    href: "/admin/customers",
    icon: Users,
    action: "View customers",
  },
];

export default function AdminDashboardPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 md:px-10">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-slate-500">
              <LayoutDashboard size={16} />
              Admin / Overview
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              Admin Dashboard
            </h1>

            <p className="mt-2 text-slate-600">
              Manage orders, artwork proofs, revisions and customers.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700">
            <ShieldCheck size={18} />
            Admin Panel
          </div>
        </div>

        <section className="mb-8 rounded-2xl bg-slate-900 p-6 text-white md:p-8">
          <p className="text-sm font-medium text-slate-300">
            DIGITAL HEROES · ADMINISTRATION
          </p>

          <h2 className="mt-3 text-2xl font-semibold md:text-3xl">
            Welcome to your control center
          </h2>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
            Manage the order workflow, review proofs and handle customer
            revision requests from one place.
          </p>

          <Link
            href="/admin/proofs"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-100"
          >
            Open Proof Management
            <ArrowUpRight size={17} />
          </Link>
        </section>

        <div className="mb-5">
          <h2 className="text-lg font-semibold text-slate-900">Management</h2>
          <p className="mt-1 text-sm text-slate-500">
            Select a section to manage your store.
          </p>
        </div>

        <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {adminModules.map((module) => {
            const Icon = module.icon;

            return (
              <Link
                key={module.title}
                href={module.href}
                className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-slate-300 hover:shadow-lg"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-800 transition group-hover:bg-slate-900 group-hover:text-white">
                  <Icon size={23} />
                </div>

                <h3 className="mt-5 font-semibold text-slate-900">
                  {module.title}
                </h3>

                <p className="mt-2 min-h-12 text-sm leading-6 text-slate-500">
                  {module.description}
                </p>

                <div className="mt-5 flex items-center justify-between text-sm font-semibold text-slate-800">
                  {module.action}
                  <ArrowUpRight
                    size={17}
                    className="transition group-hover:translate-x-1"
                  />
                </div>
              </Link>
            );
          })}
        </section>

        <p className="mt-8 text-xs leading-5 text-slate-500">
          Order statistics can be connected to Supabase after the relevant admin
          queries and permissions are verified.
        </p>
      </div>
    </main>
  );
}
