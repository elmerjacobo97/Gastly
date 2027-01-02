import Link from "next/link";
import { LayoutDashboardIcon } from "lucide-react";

import { EskalaSignature } from "@/components/eskala-signature";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="page-grid">
      <main
        data-not-found
        className="mx-auto flex min-h-svh w-full max-w-5xl flex-col items-center justify-between gap-16 px-6 py-8"
      >
        <Logo />

        <div className="flex flex-col items-center gap-6 text-center">
          <p
            aria-hidden="true"
            className="font-pixel text-8xl leading-none text-muted-foreground sm:text-9xl"
          >
            404
          </p>
          <h1 className="max-w-2xl font-pixel text-3xl text-balance sm:text-4xl">
            Esta página no existe o cambió de lugar
          </h1>
          <p className="max-w-xl text-pretty text-muted-foreground">
            Vuelve a tu panel para seguir revisando tus movimientos,
            presupuestos y metas.
          </p>
          <Button size="lg" render={<Link href="/" />} nativeButton={false}>
            <LayoutDashboardIcon data-icon="inline-start" />
            Ir al panel
          </Button>
        </div>

        <footer className="flex flex-col items-center gap-2 text-center">
          <p className="text-sm text-muted-foreground">
            Si llegaste desde un enlace guardado, actualízalo.
          </p>
          <EskalaSignature />
        </footer>
      </main>
    </div>
  );
}
