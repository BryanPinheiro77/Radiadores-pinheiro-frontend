interface QueryNoticeProps {
  isFetching: boolean
  isError: boolean
  hasData: boolean
  onRetry: () => void
}

export default function QueryNotice({ isFetching, isError, hasData, onRetry }: QueryNoticeProps) {
  if (isError) return (
    <div role="alert" className="text-red-400 text-sm flex items-center gap-3">
      <span>{hasData ? 'Não foi possível atualizar. Exibindo os últimos dados carregados.' : 'Não foi possível carregar os dados.'}</span>
      <button type="button" onClick={onRetry} className="underline">Tentar novamente</button>
    </div>
  )
  return isFetching && hasData ? <p role="status" className="text-white/40 text-xs">Atualizando...</p> : null
}
