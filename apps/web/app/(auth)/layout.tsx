import { EskalaSignature } from "@/components/eskala-signature";
import { Logo } from "@/components/logo";
import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata;

type AuthLayoutProps = {
  children: React.ReactNode;
};

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="page-grid flex min-h-svh flex-col items-center justify-center bg-background px-6 py-12">
      <div className="flex w-full max-w-sm flex-col items-center gap-6">
        <header className="flex flex-col items-center gap-3 text-center">
          <h1>
            <Logo />
          </h1>
          <p className="max-w-sm text-pretty text-sm leading-6 text-muted-foreground">
            Controla tus ingresos, gastos y presupuestos en un solo lugar.
          </p>
        </header>
        {children}
        <EskalaSignature />
      </div>
    </main>
  );
}
