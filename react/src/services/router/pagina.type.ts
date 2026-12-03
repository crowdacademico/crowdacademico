import type { UseAuthReturn } from '../3-auth/hook/use-auth';

// A prop de toda página roteada: o mesmo auth de App.tsx.
export interface PropsPagina {
  auth: UseAuthReturn;
}
