import { useCallback, useMemo } from 'react';
import { useInfiniteQuery, type QueryKey } from '@tanstack/react-query';

import type { PaginaLista } from '@/services/recursos';

export type ListaPaginada<T> = {
  items: T[];
  total: number | null;
  cargando: boolean;
  refrescando: boolean;
  cargandoMas: boolean;
  hayMas: boolean;
  error: unknown;
  errorAlCargarMas: unknown;
  refrescar: () => Promise<unknown>;
  cargarMas: () => void;
};

export function useListaPaginada<T>(
  clave: QueryKey,
  cargarPagina: (pagina: number) => Promise<PaginaLista<T>>,
  habilitada = true,
): ListaPaginada<T> {
  const consulta = useInfiniteQuery({
    queryKey: clave,
    queryFn: ({ pageParam }) => cargarPagina(pageParam),
    initialPageParam: 1,
    getNextPageParam: (ultima, paginas) => (ultima.haySiguiente ? paginas.length + 1 : undefined),
    enabled: habilitada,
  });

  const paginas = consulta.data?.pages;
  const items = useMemo(() => paginas?.flatMap((pagina) => pagina.items) ?? [], [paginas]);

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = consulta;
  const cargarMas = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  return {
    items,
    total: paginas?.[0]?.total ?? null,
    cargando: habilitada && consulta.isPending,
    refrescando: consulta.isRefetching && !isFetchingNextPage,
    cargandoMas: isFetchingNextPage,
    hayMas: hasNextPage,
    error: consulta.isFetchNextPageError ? null : consulta.error,
    errorAlCargarMas: consulta.isFetchNextPageError ? consulta.error : null,
    refrescar: consulta.refetch,
    cargarMas,
  };
}
