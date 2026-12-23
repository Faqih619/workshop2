import Link from "next/link";
import Image from "next/image";

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-white text-[#102B4E]">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white p-1 shadow-sm">
            <Image src="/mintskill-mark.png" alt="MINTskill logo" width={52} height={42} className="h-full w-full object-contain" priority />
          </span>
          <span className="text-2xl font-extrabold tracking-tight">MINT<span className="text-[#159B8C]">skill</span></span>
        </Link>
        <div className="hidden items-center gap-7 text-sm font-medium text-slate-600 sm:flex">
          <Link href="/login" className="transition hover:text-[#159B8C]">Login</Link>
          <Link href="/register-company" className="transition hover:text-[#159B8C]">For companies</Link>
          <Link href="/register" className="rounded-lg bg-[#102B4E] px-5 py-2.5 font-semibold text-white shadow-sm transition hover:bg-[#0B1F38]">Get started</Link>
        </div>
      </nav>

      <section className="mx-auto flex min-h-[76vh] max-w-7xl flex-col items-center justify-center px-6 pb-20 pt-12 text-center">
        <span className="mb-6 rounded-full border border-[#159B8C]/20 bg-[#159B8C]/10 px-4 py-2 text-sm font-semibold text-[#11796F]">Your career journey starts here</span>
        <h1 className="max-w-4xl text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl lg:text-7xl">Build your skills.<br /><span className="text-[#159B8C]">Shape your future.</span></h1>
        <p className="mt-7 max-w-2xl text-base leading-8 text-slate-600 sm:text-lg">Discover opportunities, identify your skill gaps, and develop the experience you need to achieve your career goals with MINTskill.</p>
        <div className="mt-9 flex flex-wrap justify-center gap-4">
          <Link href="/register" className="rounded-lg bg-[#102B4E] px-7 py-3.5 font-semibold text-white shadow-md transition hover:bg-[#0B1F38]">Create an account</Link>
          <Link href="/register-company" className="rounded-lg border border-[#102B4E]/20 bg-white px-7 py-3.5 font-semibold text-[#102B4E] transition hover:border-[#159B8C] hover:text-[#11796F]">Register your company</Link>
          <Link href="/login" className="rounded-lg px-7 py-3.5 font-semibold text-[#159B8C] transition hover:bg-[#159B8C]/10">Sign in</Link>
        </div>
        <div className="mt-16 flex flex-wrap items-center justify-center gap-8 text-sm text-slate-500">
          <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#159B8C]" /> Discover opportunities</span>
          <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#159B8C]" /> Develop your skills</span>
          <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#102B4E]" /> Track your progress</span>
        </div>
      </section>
      <footer className="border-t border-slate-200 bg-white/70 px-6 py-6 text-center text-sm text-slate-500">MINTskill · Empowering students to reach their potential.</footer>
    </main>
  );
}
