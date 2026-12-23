import Image from "next/image";

export function StatusPage({ missing }: { missing: boolean }) {
  return (
    <main style={{ minHeight: "100svh", display: "grid", placeItems: "center", background: "#faf6ed", color: "#382c27", fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
      <section style={{ maxWidth: 440, padding: "32px 24px" }}>
        <Image unoptimized src="/anatomy/heart/thumb.webp" width={88} height={88} alt="" />
        <p style={{ color: "#864132" }}>人体解剖工作室 · {missing ? "404" : "500"}</p>
        <h1 style={{ fontSize: 26 }}>{missing ? "找不到这个页面" : "页面暂时无法加载"}</h1>
        <p style={{ lineHeight: 1.7, marginBottom: 28 }}>
          {missing ? "请检查网址，或返回首页继续学习。" : "请稍后刷新页面，或返回首页重新打开。"}
        </p>
        <form action="/zh"><button type="submit" style={{ cursor: "pointer", font: "inherit", border: 0, background: "#9c4030", color: "white", padding: "13px 28px", borderRadius: 16, textDecoration: "none" }}>返回首页</button></form>
      </section>
    </main>
  );
}
