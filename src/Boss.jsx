/* The main owner's own page (/boss): password once, then every shop is one tap away. */
import React, { useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { pathFor } from "./lib/shopRoute.js";

const NAME = "jasparembugua";
const EMAIL = `${NAME}@bypassshop.co`;
export const BOSS_KEY = "bp-boss";
const wrap = "min-h-screen bg-[#070B12] text-white p-5 pt-14";
const big = "w-full rounded-xl p-4 mb-2 text-left font-bold bg-[#101A2E] ring-1 ring-white/15";

export default function Boss() {
  const [state, setState] = useState({ loading: true, shops: null });
  const [pass, setPass] = useState("");
  const [msg, setMsg] = useState("");

  const load = async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user || user.email !== EMAIL) return setState({ loading: false, shops: null });
    const r = await supabase.from("user_shops").select("shops(slug, name)").eq("user_id", user.id);
    if (r.error) { setMsg(r.error.message); return setState({ loading: false, shops: [] }); }
    try { localStorage.setItem(BOSS_KEY, "1"); } catch { /* private mode */ }
    setState({ loading: false, shops: r.data.map((x) => x.shops).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name)) });
  };
  useEffect(() => { load(); }, []);

  const signIn = async (e) => {
    e.preventDefault(); setMsg("");
    const { error } = await supabase.auth.signInWithPassword({ email: EMAIL, password: pass });
    if (error) setMsg("Wrong password."); else load();
  };
  const signOut = async () => {
    try { localStorage.removeItem(BOSS_KEY); } catch { /* private mode */ }
    await supabase.auth.signOut();
    window.location.assign("/");
  };

  if (state.loading) return <div className={wrap}>Opening…</div>;
  return (
    <div className={wrap}>
      <main className="max-w-sm mx-auto">
        <h1 className="text-2xl font-extrabold mb-1">Welcome, Mr Mbugua</h1>
        {!state.shops ? (
          <form onSubmit={signIn}>
            <p className="text-sm text-[#9FB3CC] mb-4">Enter your password once. This phone will remember you.</p>
            <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} aria-label="Password"
              autoComplete="current-password" className="w-full rounded-xl bg-[#101A2E] ring-1 ring-white/15 p-3 mb-3 text-base" />
            <button className="w-full rounded-xl p-3 font-bold bg-[#2563EB]">Open</button>
          </form>
        ) : (
          <>
            <p className="text-sm text-[#9FB3CC] mb-4">Which shop?</p>
            {state.shops.map((s) => (
              <button key={s.slug} className={big} onClick={() => window.location.assign(pathFor("staff", s.slug))}>{s.name}</button>
            ))}
            <button onClick={signOut} className="mt-6 text-xs text-[#6F8299]">Sign out of this phone</button>
          </>
        )}
        {msg && <p role="alert" className="text-sm text-[#FCA5A5] mt-3">{msg}</p>}
      </main>
    </div>
  );
}
