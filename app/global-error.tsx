"use client";

import { StatusPage } from "./components/StatusPage";

export default function GlobalError() {
  return (
    <html lang="zh-CN">
      <head><title>页面暂时无法加载 · 人体解剖工作室</title></head>
      <body style={{ margin: 0 }}><StatusPage missing={false} /></body>
    </html>
  );
}
