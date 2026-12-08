'use client'

import { useState } from 'react'
import { Pencil } from 'lucide-react'
import type { Produto } from '../../types'
import { Button, Input, Modal } from '../../components/ui'
import { editarProduto } from '../../actions/produtos.actions'

export function EditarProdutoButton({ produto }: { produto: Produto }) {
  const [open, setOpen] = useState(false)
  const [nome, setNome] = useState(produto.nome)
  const [categoria, setCategoria] = useState(produto.categoria)
  const [preco, setPreco] = useState(String(produto.precoVenda))
  const [estoque, setEstoque] = useState(String(produto.estoque))
  const [estoqueMinimo, setEstoqueMinimo] = useState(String(produto.estoqueMinimo))
  const [geraComissao, setGeraComissao] = useState(produto.geraComissao)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  function abrir() {
    setNome(produto.nome)
    setCategoria(produto.categoria)
    setPreco(String(produto.precoVenda))
    setEstoque(String(produto.estoque))
    setEstoqueMinimo(String(produto.estoqueMinimo))
    setGeraComissao(produto.geraComissao)
    setErro(null)
    setOpen(true)
  }

  async function handleSalvar() {
    if (!nome.trim()) {
      setErro('Digite o nome do produto.')
      return
    }
    const precoNum = Number(preco.replace(',', '.'))
    const estoqueNum = Number(estoque)
    const minNum = Number(estoqueMinimo)
    if (Number.isNaN(precoNum) || precoNum < 0) {
      setErro('Informe um preço válido.')
      return
    }
    setSalvando(true)
    setErro(null)
    try {
      const resultado = await editarProduto(produto.id, {
        nome,
        categoria,
        precoVenda: precoNum,
        estoque: Number.isNaN(estoqueNum) ? 0 : estoqueNum,
        estoqueMinimo: Number.isNaN(minNum) ? 0 : minNum,
        geraComissao,
      })
      if (resultado.error) {
        setErro(resultado.error)
        return
      }
      setOpen(false)
    } catch {
      setErro('Não foi possível salvar. Tente de novo.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <>
      <Button size="sm" variant="ghost" onClick={abrir} aria-label={`Editar ${produto.nome}`}>
        <Pencil size={15} aria-hidden="true" />
        Editar
      </Button>

      <Modal open={open} onClose={() => setOpen(false)} title="Editar produto">
        <div className="flex flex-col gap-4">
          <Input label="Nome" value={nome} onChange={(e) => setNome(e.target.value)} />
          <Input label="Categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} />
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Preço (R$)"
              type="number"
              min={0}
              step="0.01"
              value={preco}
              onChange={(e) => setPreco(e.target.value)}
            />
            <Input
              label="Estoque"
              type="number"
              min={0}
              value={estoque}
              onChange={(e) => setEstoque(e.target.value)}
            />
            <Input
              label="Estoque mín."
              type="number"
              min={0}
              value={estoqueMinimo}
              onChange={(e) => setEstoqueMinimo(e.target.value)}
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-text-primary">
            <input
              type="checkbox"
              checked={geraComissao}
              onChange={(e) => setGeraComissao(e.target.checked)}
              className="h-4 w-4 accent-brass"
            />
            Entra na comissão dos barbeiros (10%)
          </label>
          {erro && <p className="text-xs text-status-red">{erro}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSalvar} disabled={salvando}>
              {salvando ? 'Salvando...' : 'Salvar'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
