export interface Produto {
  id: string
  nome: string
  precoVenda: number
  estoque: number
  estoqueMinimo: number
  categoria: string
  geraComissao: boolean
}
