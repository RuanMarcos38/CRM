import './globals.css';
import './crm-template.css';
import type { Metadata } from 'next';
import { getPublicAppUrl, getSupabaseAnonKey, getSupabaseUrl } from '@/lib/supabase/env';
import { PwaRegister } from '@/components/PwaRegister';
import { connection } from 'next/server';

export const metadata: Metadata = {
  title: 'CRM',
  description: 'Plataforma de gestão comercial, relacionamento e atendimento.'
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection();
  const runtimeEnv = {
    supabaseUrl: getSupabaseUrl(),
    supabaseAnonKey: getSupabaseAnonKey(),
    appUrl: getPublicAppUrl()
  };
  const runtimeEnvScript = 'window.__ECOJOI_PUBLIC_ENV__=' + JSON.stringify(runtimeEnv).replace(/</g, '\\u003c') + ';';

  return (
    <html lang="pt-BR">
      <body>
        <script dangerouslySetInnerHTML={{ __html: runtimeEnvScript }} />
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
