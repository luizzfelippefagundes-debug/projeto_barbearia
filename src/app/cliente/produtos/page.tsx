import { SectionHeading } from '../../../components/ui'
import { CadastrarWhatsappCard } from '../../../components/perfil/CadastrarWhatsappCard'
import { LojaProdutosClient } from '../../../components/cliente/LojaProdutosClient'
import { requireClienteAtual } from '../../../lib/clienteAuth'
import { getProdutosAtivos } from '../../../db/queries/produtos'

export default async function ClienteProdutosPage() {
  const cliente = await requireClienteAtual()

  if (!cliente.telefone) {
    return (
      <div className="lg:mx-auto lg:max-w-3xl">
        <CadastrarWhatsappCard titulo="Antes de reservar produtos, cadastre seu WhatsApp" />
      </div>
    )
  }

  const todosProdutos = await getProdutosAtivos(cliente.barbeariaId)
  const disponiveis = todosProdutos.filter((p) => p.estoque > 0 && p.precoVenda > 0)

  return (
    <div className="lg:mx-auto lg:max-w-3xl">
      <SectionHeading>Produtos</SectionHeading>
      <LojaProdutosClient produtos={disponiveis} />
    </div>
  )
}
