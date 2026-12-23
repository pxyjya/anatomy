// Next also emits a static 500 page, separate from the React error boundary.
import Head from "next/head";
import { StatusPage } from "../app/components/StatusPage";

export default function ServerError() {
  return (
    <div lang="zh-CN">
      <Head><title>页面暂时无法加载 · 人体解剖工作室</title></Head>
      <StatusPage missing={false} />
    </div>
  );
}
