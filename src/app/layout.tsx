import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "项目生成管理台",
  description: "批量管理 Trae 项目生成、验证和 GitHub 提交流程",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full bg-slate-100 text-slate-950">{children}</body>
    </html>
  );
}
