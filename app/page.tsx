import { Dashboard } from "@/components/dashboard";

/**
 * El dashboard entero es un Client Component: vive de estado local,
 * localStorage y eventos. Esta página solo lo monta.
 */
export default function Pagina() {
  return <Dashboard />;
}
