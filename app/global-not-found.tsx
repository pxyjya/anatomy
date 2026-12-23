import { StatusPage } from "./components/StatusPage";

export const metadata = { title: "找不到这个页面 · 人体解剖工作室" };

export default function GlobalNotFound() {
  return (
    <html lang="zh-CN">
      <body style={{ margin: 0 }}><StatusPage missing /></body>
    </html>
  );
}
