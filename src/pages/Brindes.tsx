import { useEffect, useState, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/hooks/use-auth'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select'
import {
  Popover, PopoverContent, PopoverTrigger
} from '@/components/ui/popover'
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList
} from '@/components/ui/command'
import { toast } from 'sonner'
import {
  Plus, CalendarDays, Search, Settings2, Download, Upload,
  FileSpreadsheet, Link as LinkIcon, Check, ChevronsUpDown,
  ChevronDown, ChevronUp
} from 'lucide-react'
import * as XLSX from 'xlsx'

const normCodigo = (v: unknown) =>
  String(v ?? '').trim().toUpperCase().replace(/\s+/g, '')

function SearchableSelect({
  options,
  value,
  onChange,
  placeholder
}: {
  options: { value: string, label: string }[],
  value: string,
  onChange: (val: string) => void,
  placeholder: string
}) {
  const [open, setOpen] = useState(false)
  const selectedLabel = options.find((opt) => opt.value === value)?.label

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between font-normal"
        >
          {value ? selectedLabel : <span className="text-muted-foreground">{placeholder}</span>}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[300px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Buscar..." />
          <CommandList>
            <CommandEmpty>Nenhum resultado encontrado.</CommandEmpty>
            <CommandGroup>
              {options.map((opt) => (
                <CommandItem
                  key={opt.value}
                  value={opt.label}
                  onSelect={() => {
                    onChange(opt.value === value ? '' : opt.value)
                    setOpen(false)
                  }}
                >
                  <Check
                    className={`mr-2 h-4 w-4 ${value === opt.value ? "opacity-100" : "opacity-0"}`}
                  />
                  {opt.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

export default function Brindes() {
  const { isAdmin, userLojaId } = useAuth()
  const [estoques, setEstoques] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [filtroSetor, setFiltroSetor] = useState('todos')
  const [busca, setBusca] = useState('')

  // Estados de Ordenação
  const [sortColumn, setSortColumn] = useState<string>('cod_loja')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')

  // Modais
  const [modalBaixaOpen, setModalBaixaOpen] = useState(false)
  const [modalNovoOpen, setModalNovoOpen] = useState(false)
  const [modalGerenciarOpen, setModalGerenciarOpen] = useState(false)
  const [modalImportarOpen, setModalImportarOpen] = useState(false)
  const [modalVincularOpen, setModalVincularOpen] = useState(false)
  const [modalImportarVinculosOpen, setModalImportarVinculosOpen] = useState(false)

  const [selectedBrinde, setSelectedBrinde] = useState<any>(null)
  const [qtdMovimentacao, setQtdMovimentacao] = useState(1)
  const [submitting, setSubmitting] = useState(false)

  // Dropdowns
  const [acoes, setAcoes] = useState<any[]>([])
  const [campanhas, setCampanhas] = useState<any[]>([])
  const [lojas, setLojas] = useState<any[]>([])

  // Form de Novo Brinde
  const [formBrinde, setFormBrinde] = useState({
    cod_boni: '', marca: '', descricao: '', validade: '', unidade: 'UN',
    acao_id: '', campanha_id: '', loja_id: '', quantidade: 0
  })

  // Form de Ajuste
  const [formAjuste, setFormAjuste] = useState({
    tipo: 'entrada',
    quantidade: 1,
    observacao: '',
    acao_id: '',
    campanha_id: ''
  })

  // Form de Vinculação Manual
  const [vincTipo, setVincTipo] = useState('acao')
  const [vincIdSelecionado, setVincIdSelecionado] = useState('')
  const [brindesSelecionadosParaVincular, setBrindesSelecionadosParaVincular] = useState<string[]>([])

  // Dados da Importação de Estoque
  const [dadosImportacao, setDadosImportacao] = useState<any[]>([])
  const [resultadoImportacao, setResultadoImportacao] = useState<{
    sucessos: number
    erros: { linha: number; motivo: string }[]
  } | null>(null)

  // Dados da Importação de Vínculos
  const [dadosImportacaoVinculos, setDadosImportacaoVinculos] = useState<any[]>([])
  const [resultadoImportacaoVinculos, setResultadoImportacaoVinculos] = useState<{
    sucessos: number
    erros: { linha: number; motivo: string }[]
  } | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const fileInputVinculosRef = useRef<HTMLInputElement>(null)

  const loadBrindes = async (showLoading = true) => {
    if (showLoading) setLoading(true)
    try {
      let query = supabase.from('vw_brindes_gestao').select('*')
      if (!isAdmin && userLojaId) {
        query = query.eq('loja_id', userLojaId)
      }
      const { data, error } = await query
      if (error) throw error
      setEstoques(data || [])
    } catch (error: any) {
      console.error(error)
      toast.error('Erro ao carregar lista de brindes.')
    } finally {
      if (showLoading) setLoading(false)
    }
  }

  const loadOpcoes = async () => {
    const [resAcoes, resCampanhas, resLojas] = await Promise.all([
      supabase.from('acoes').select('id, nome, setor').order('nome'),
      supabase.from('campanhas').select('id, nome, setor').order('nome'),
      supabase.from('lojas').select('id, nome_loja, cod_loja').order('nome_loja')
    ])
    if (resAcoes.data) setAcoes(resAcoes.data)
    if (resCampanhas.data) setCampanhas(resCampanhas.data)
    if (resLojas.data) setLojas(resLojas.data)
  }

  useEffect(() => {
    if (userLojaId || isAdmin) {
      loadBrindes()
      if (isAdmin) loadOpcoes()
    }
  }, [userLojaId, isAdmin])

  // --- GERENTE: BAIXA ---
  const handleRegistrarBaixa = async () => {
    if (!selectedBrinde || qtdMovimentacao <= 0) return
    if (qtdMovimentacao > selectedBrinde.saldo_loja) {
      toast.error('Quantidade maior que o saldo da loja.')
      return
    }

    setSubmitting(true)
    try {
      const { error } = await supabase.rpc('registrar_baixa_brinde', {
        p_brinde_id: selectedBrinde.brinde_id,
        p_loja_id: selectedBrinde.loja_id,
        p_quantidade: qtdMovimentacao,
        p_observacao: 'Baixa via portal (Gerente)',
      })
      if (error) throw error
      toast.success('Baixa registrada!')
      setModalBaixaOpen(false)
      setQtdMovimentacao(1)
      await loadBrindes(false)
    } catch (error: any) {
      toast.error(error.message || 'Erro ao registrar baixa.')
    } finally {
      setSubmitting(false)
    }
  }

  // --- ADMIN: NOVO BRINDE (A PROVA DE FALHAS) ---
  const handleSalvarNovoBrinde = async () => {
    console.log("🚀 Iniciando salvamento...");
    console.log("📦 Dados do formulário:", formBrinde);

    if (!formBrinde.cod_boni || !formBrinde.descricao || !formBrinde.loja_id) {
      toast.error('Preencha Cód. Boni, Descrição e Loja de Destino.')
      return
    }

    setSubmitting(true)
    try {
      let idLojaReal = formBrinde.loja_id;
      if (idLojaReal.length !== 36) {
        const index = parseInt(idLojaReal) - 1;
        if (lojas[index]) {
          idLojaReal = lojas[index].id; 
        } else {
          throw new Error("Não foi possível identificar a loja selecionada. Recarregue a página.");
        }
      }

      // 1. Verifica se o brinde já existe
      const { data: brindeExistente, error: errBusca } = await supabase
        .from('brindes')
        .select('id')
        .eq('cod_boni', formBrinde.cod_boni)
        .maybeSingle()

      if (errBusca) throw errBusca;
      
      let brindeId = brindeExistente?.id

      if (brindeExistente) {
        // 2. Atualiza
        const { error: updateError } = await supabase
          .from('brindes')
          .update({
            marca: formBrinde.marca || null,
            descricao: formBrinde.descricao,
            validade: formBrinde.validade || null,
            acao_id: (formBrinde.acao_id && formBrinde.acao_id !== 'none' && formBrinde.acao_id.length === 36) ? formBrinde.acao_id : null,
            campanha_id: (formBrinde.campanha_id && formBrinde.campanha_id !== 'none' && formBrinde.campanha_id.length === 36) ? formBrinde.campanha_id : null,
          })
          .eq('id', brindeId)
        
        if (updateError) throw updateError
      } else {
        // 3. Cria e depois busca o UUID real
        const { error: brindeError } = await supabase
          .from('brindes')
          .insert([{
            cod_boni: formBrinde.cod_boni,
            marca: formBrinde.marca,
            descricao: formBrinde.descricao,
            validade: formBrinde.validade || null,
            unidade: formBrinde.unidade,
            acao_id: (formBrinde.acao_id && formBrinde.acao_id !== 'none' && formBrinde.acao_id.length === 36) ? formBrinde.acao_id : null,
            campanha_id: (formBrinde.campanha_id && formBrinde.campanha_id !== 'none' && formBrinde.campanha_id.length === 36) ? formBrinde.campanha_id : null,
          }])

        if (brindeError) throw brindeError
        
        const { data: brindeCriado } = await supabase
          .from('brindes')
          .select('id')
          .eq('cod_boni', formBrinde.cod_boni)
          .single()
          
        brindeId = brindeCriado.id
      }

      // 4. Insere o estoque
      if (formBrinde.quantidade > 0 && brindeId) {
        const { error: erroEstoque } = await supabase.rpc('ajustar_estoque_loja', {
          p_brinde_id: brindeId,
          p_loja_id: idLojaReal,
          p_quantidade: formBrinde.quantidade,
          p_tipo: 'entrada',
          p_observacao: 'Carga inicial via cadastro'
        })
        
        if (erroEstoque) throw erroEstoque
      }

      toast.success('Brinde processado com sucesso!')
      setModalNovoOpen(false)
      setFormBrinde({ cod_boni: '', marca: '', descricao: '', validade: '', unidade: 'UN', acao_id: '', campanha_id: '', loja_id: '', quantidade: 0 })
      await loadBrindes(false)
    } catch (error: any) {
      console.error("❌ ERRO FATAL:", error);
      toast.error(error.message || 'Erro ao processar o cadastro.')
    } finally {
      setSubmitting(false)
    }
  }

  // --- ADMIN: AJUSTE MANUAL ---
  const handleAjustarEstoque = async () => {
    if (!selectedBrinde || formAjuste.quantidade <= 0) return

    setSubmitting(true)
    try {
      const { error } = await supabase.rpc('ajustar_estoque_loja', {
        p_brinde_id: selectedBrinde.brinde_id,
        p_loja_id: selectedBrinde.loja_id,
        p_quantidade: formAjuste.quantidade,
        p_tipo: formAjuste.tipo,
        p_observacao: formAjuste.observacao || 'Ajuste manual'
      })

      if (error) throw error
      toast.success('Estoque ajustado com sucesso!')
      setModalGerenciarOpen(false)
      await loadBrindes(false)
    } catch (error: any) {
      toast.error(error.message || 'Erro ao ajustar estoque.')
    } finally {
      setSubmitting(false)
    }
  }

  // --- ADMIN: VINCULAR MANUALMENTE ---
  const handleSalvarVinculos = async () => {
    if (!vincIdSelecionado) {
      toast.error('Selecione uma Ação ou Campanha.');
      return;
    }
    if (brindesSelecionadosParaVincular.length === 0) {
      toast.error('Selecione pelo menos um brinde na lista.');
      return;
    }

    setSubmitting(true);
    try {
      const brindesIdsParaAtualizar = Array.from(new Set(
        brindesSelecionadosParaVincular
          .map(id => estoques.find(e => e.estoque_id === id)?.brinde_id)
          .filter(Boolean)
      )) as string[];

      if (brindesIdsParaAtualizar.length === 0) {
        throw new Error("Nenhum brinde válido selecionado para atualizar.");
      }

      const updateData = vincTipo === 'acao'
        ? { acao_id: vincIdSelecionado, campanha_id: null }
        : { campanha_id: vincIdSelecionado, acao_id: null };

      for (const brindeId of brindesIdsParaAtualizar) {
        const { error } = await supabase
          .from('brindes')
          .update(updateData)
          .eq('id', brindeId);

        if (error) throw error;
      }

      toast.success('Vínculo aplicado com sucesso!');
      setModalVincularOpen(false);
      setBrindesSelecionadosParaVincular([]);
      setVincIdSelecionado('');
      await loadBrindes(false);
    } catch (error: any) {
      console.error("Erro geral na vinculação:", error);
      toast.error('Erro ao vincular brindes: ' + (error.message || 'Erro desconhecido'));
    } finally {
      setSubmitting(false);
    }
  }

  const handleToggleBrindeVincular = (estoqueId: string) => {
    setBrindesSelecionadosParaVincular(prev =>
      prev.includes(estoqueId)
        ? prev.filter(id => id !== estoqueId)
        : [...prev, estoqueId]
    );
  }

  // --- LÓGICA DE ORDENAÇÃO ---
  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      setSortColumn(column)
      setSortDirection('asc')
    }
  }

  const renderSortIcon = (column: string) => {
    if (sortColumn !== column) return <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50" />
    return sortDirection === 'asc' ? <ChevronUp className="ml-2 h-4 w-4" /> : <ChevronDown className="ml-2 h-4 w-4" />
  }

  // --- EXPORTAR DADOS (AUDITORIA COM ENTRADAS E SAÍDAS) ---
  const handleExportar = async () => {
    if (dadosFiltrados.length === 0) {
      toast.error('Não há dados para exportar com os filtros atuais.')
      return
    }

    setSubmitting(true)
    try {
      const brindeIds = [...new Set(dadosFiltrados.map(item => item.brinde_id))]
      const lojaIds = [...new Set(dadosFiltrados.map(item => item.loja_id))]

      const { data: movimentacoes, error } = await supabase
        .from('brindes_movimentacoes')
        .select('brinde_id, loja_destino_id, tipo, quantidade')
        .in('brinde_id', brindeIds)
        .in('loja_destino_id', lojaIds)

      if (error) throw error

      const totaisPorBrindeLoja: Record<string, { entradas: number, saidas: number }> = {}

      movimentacoes?.forEach(mov => {
        const chave = `${mov.brinde_id}_${mov.loja_destino_id}`
        if (!totaisPorBrindeLoja[chave]) {
          totaisPorBrindeLoja[chave] = { entradas: 0, saidas: 0 }
        }
        
        if (mov.tipo === 'baixa' || mov.tipo === 'saida') {
          totaisPorBrindeLoja[chave].saidas += mov.quantidade
        } else {
          totaisPorBrindeLoja[chave].entradas += mov.quantidade
        }
      })

      const dadosExportar = dadosFiltrados.map(item => {
        const chave = `${item.brinde_id}_${item.loja_id}`
        const mov = totaisPorBrindeLoja[chave] || { entradas: 0, saidas: 0 }

        return {
          'Cód. Boni': item.cod_boni,
          'Descrição': item.descricao,
          'Marca': item.marca,
          'Loja': `${item.cod_loja} - ${item.nome_loja}`,
          'Ação/Campanha': item.acao_nome || item.campanha_nome || 'Avulso',
          'Setor': item.setor || item.campanha_setor || 'Trade',
          'Início': item.acao_inicio ? new Date(`${item.acao_inicio}T00:00:00`).toLocaleDateString('pt-BR') : 
                    item.campanha_inicio ? new Date(`${item.campanha_inicio}T00:00:00`).toLocaleDateString('pt-BR') : '',
          'Fim': item.acao_fim ? new Date(`${item.acao_fim}T00:00:00`).toLocaleDateString('pt-BR') : 
                 item.campanha_fim ? new Date(`${item.campanha_fim}T00:00:00`).toLocaleDateString('pt-BR') : '',
          'Validade': item.validade ? new Date(`${item.validade}T00:00:00`).toLocaleDateString('pt-BR') : '',
          'Total Entradas': mov.entradas,
          'Total Saídas': mov.saidas,
          'Saldo Atual na Loja': item.saldo_loja,
          'Status': isProximoVencimento(item.validade) ? 'Vencendo' : 'OK'
        }
      })

      const ws = XLSX.utils.json_to_sheet(dadosExportar)
      
      const wscols = [
        { wch: 15 }, { wch: 30 }, { wch: 15 }, { wch: 25 }, 
        { wch: 30 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, 
        { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 15 }, { wch: 10 }
      ]
      ws['!cols'] = wscols

      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, "Auditoria_Brindes")
      XLSX.writeFile(wb, `auditoria_brindes_${new Date().toISOString().split('T')[0]}.xlsx`)
      toast.success('Relatório com movimentações exportado com sucesso!')
    } catch (error: any) {
      console.error(error)
      toast.error('Erro ao gerar relatório: ' + error.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleBaixarModeloVinculos = () => {
    const dadosModelo = [
      { 'Cód. Boni': 'TESTE-002', 'Cód. Loja': 'L35', 'Nome da Ação': 'BAUNY', 'Nome da Campanha': '' },
      { 'Cód. Boni': 'TESTE-007', 'Cód. Loja': 'L83', 'Nome da Ação': '', 'Nome da Campanha': 'Corridinha Color Affair' },
    ]
    const ws = XLSX.utils.json_to_sheet(dadosModelo)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Modelo_Vinculos")
    XLSX.writeFile(wb, 'modelo_vinculos.xlsx')
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (evt) => {
      const bstr = evt.target?.result
      const wb = XLSX.read(bstr, { type: 'binary' })
      const wsname = wb.SheetNames[0]
      const ws = wb.Sheets[wsname]
      const data = XLSX.utils.sheet_to_json(ws)

      setResultadoImportacao(null)
      setDadosImportacao(data)
      setModalImportarOpen(true)
    }
    reader.readAsBinaryString(file)
    e.target.value = ''
  }

  const handleFileVinculosChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (evt) => {
      const bstr = evt.target?.result
      const wb = XLSX.read(bstr, { type: 'binary' })
      const wsname = wb.SheetNames[0]
      const ws = wb.Sheets[wsname]
      const data = XLSX.utils.sheet_to_json(ws)

      setResultadoImportacaoVinculos(null)
      setDadosImportacaoVinculos(data)
      setModalImportarVinculosOpen(true)
    }
    reader.readAsBinaryString(file)
    e.target.value = ''
  }

  // --- PROCESSAR IMPORTAÇÃO DE ESTOQUE ---
  const confirmarImportacao = async () => {
    setSubmitting(true)
    const erros: { linha: number; motivo: string }[] = []
    let sucessos = 0

    try {
      const formatarDataExcel = (val: any) => {
        if (!val) return null;
        if (typeof val === 'number') {
          const date = new Date(Math.round((val - 25569) * 86400 * 1000));
          return date.toISOString().split('T')[0];
        }
        if (typeof val === 'string' && val.includes('/')) {
          const [dia, mes, ano] = val.split('/');
          return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
        }
        const date = new Date(val);
        return !isNaN(date.getTime()) ? date.toISOString().split('T')[0] : null;
      }

      const lojasPorCodigo = new Map<string, any>()
      for (const l of lojas) {
        lojasPorCodigo.set(normCodigo(l.cod_loja), l)
      }

      if (lojasPorCodigo.size === 0) {
        toast.error('Nenhuma loja foi carregada. Recarregue a página.')
        setSubmitting(false)
        return
      }

      for (let i = 0; i < dadosImportacao.length; i++) {
        const row: any = dadosImportacao[i]
        const linhaPlanilha = i + 2

        const codBoni = String(row['Cód. Boni'] || '').trim()
        const descricao = row['Descrição'] || ''
        const codLojaRaw = row['Loja'] ?? row['Cód. Loja'] ?? row['COD LOJA'] ?? row['cod_loja'] ?? ''
        const codLoja = normCodigo(codLojaRaw)

        if (!codBoni || !descricao || !codLoja) {
          erros.push({ linha: linhaPlanilha, motivo: 'Linha incompleta (Cód. Boni / Descrição / Loja vazios)' })
          continue
        }

        const loja = lojasPorCodigo.get(codLoja)
        if (!loja) {
          erros.push({ linha: linhaPlanilha, motivo: `Loja "${codLojaRaw}" não encontrada.` })
          continue
        }

        const validadeFormatada = formatarDataExcel(row['Validade'])
        const quantidade = Number(row['Saldo Loja']) || 0
        const marca = row['Marca'] || ''

        const { data: existente, error: errBusca } = await supabase
          .from('brindes')
          .select('id')
          .eq('cod_boni', codBoni)
          .maybeSingle()

        if (errBusca) {
          erros.push({ linha: linhaPlanilha, motivo: `Erro ao buscar brinde: ${errBusca.message}` })
          continue
        }

        let brindeId = existente?.id

        if (existente) {
          const { error: errUpd } = await supabase.from('brindes').update({
            marca, descricao, validade: validadeFormatada
          }).eq('id', brindeId)
          if (errUpd) {
            erros.push({ linha: linhaPlanilha, motivo: `Erro ao atualizar brinde: ${errUpd.message}` })
            continue
          }
        } else {
          const { error: erroCriacao } = await supabase.from('brindes').insert([{
            cod_boni: codBoni, marca, descricao, validade: validadeFormatada, unidade: 'UN'
          }])

          if (erroCriacao) {
            erros.push({ linha: linhaPlanilha, motivo: `Erro ao criar brinde: ${erroCriacao.message}` })
            continue
          }
          
          const { data: brindeCriado } = await supabase.from('brindes').select('id').eq('cod_boni', codBoni).single()
          brindeId = brindeCriado?.id
        }

        if (brindeId && quantidade > 0) {
          const { data: estoqueAtual, error: errEstoque } = await supabase
            .from('brindes_estoque_lojas')
            .select('id, quantidade')
            .eq('brinde_id', brindeId)
            .eq('loja_id', loja.id)
            .maybeSingle();

          if (errEstoque) {
            erros.push({ linha: linhaPlanilha, motivo: `Erro ao checar estoque: ${errEstoque.message}` });
            continue;
          }

          if (estoqueAtual) {
            const { error: errUpdate } = await supabase
              .from('brindes_estoque_lojas')
              .update({ quantidade: estoqueAtual.quantidade + quantidade })
              .eq('id', estoqueAtual.id);
            if (errUpdate) {
              erros.push({ linha: linhaPlanilha, motivo: `Erro ao atualizar saldo: ${errUpdate.message}` });
              continue;
            }
          } else {
            const { error: errInsert } = await supabase
              .from('brindes_estoque_lojas')
              .insert({ brinde_id: brindeId, loja_id: loja.id, quantidade: quantidade });
            if (errInsert) {
              erros.push({ linha: linhaPlanilha, motivo: `Erro ao inserir saldo: ${errInsert.message}` });
              continue;
            }
          }

          const { error: errMov } = await supabase
            .from('brindes_movimentacoes')
            .insert({
              brinde_id: brindeId,
              tipo: 'entrada_central',
              quantidade: quantidade,
              loja_destino_id: String(loja.id),
              observacao: 'Importação via planilha'
            });

          if (errMov) console.warn('Aviso: Saldo atualizado, mas o histórico falhou:', errMov);
        }

        sucessos++
      }

      setResultadoImportacao({ sucessos, erros })

      if (sucessos > 0) toast.success(`${sucessos} brinde(s) importado(s)!`)
      if (erros.length > 0) toast.error(`${erros.length} linha(s) com erro.`)

      if (erros.length === 0) setModalImportarOpen(false)
      await loadBrindes(false)
    } catch (error: any) {
      toast.error('Erro inesperado na importação.')
    } finally {
      setSubmitting(false)
    }
  }

  // --- PROCESSAR IMPORTAÇÃO DE VÍNCULOS (PLANILHA) ---
  const confirmarImportacaoVinculos = async () => {
    setSubmitting(true)
    const erros: { linha: number; motivo: string }[] = []
    let sucessos = 0

    try {
      const acoesPorNome = new Map<string, string>()
      acoes.forEach(a => acoesPorNome.set(normCodigo(a.nome), a.id))

      const campanhasPorNome = new Map<string, string>()
      campanhas.forEach(c => campanhasPorNome.set(normCodigo(c.nome), c.id))

      const lojasPorCodigo = new Map<string, any>()
      for (const l of lojas) {
        lojasPorCodigo.set(normCodigo(l.cod_loja), l)
      }

      for (let i = 0; i < dadosImportacaoVinculos.length; i++) {
        const row: any = dadosImportacaoVinculos[i]
        const linhaPlanilha = i + 2

        const codBoni = String(row['Cód. Boni'] || '').trim()
        const codLojaRaw = row['Cód. Loja'] ?? row['Loja'] ?? row['cod_loja'] ?? ''
        const codLoja = normCodigo(codLojaRaw)
        const nomeAcao = String(row['Nome da Ação'] || row['Ação'] || '').trim()
        const nomeCampanha = String(row['Nome da Campanha'] || row['Campanha'] || '').trim()

        if (!codBoni || !codLoja) {
          erros.push({ linha: linhaPlanilha, motivo: 'Cód. Boni e Cód. Loja são obrigatórios.' })
          continue
        }

        if (!nomeAcao && !nomeCampanha) {
          erros.push({ linha: linhaPlanilha, motivo: 'Preencha o Nome da Ação ou o Nome da Campanha.' })
          continue
        }

        const loja = lojasPorCodigo.get(codLoja)
        if (!loja) {
          erros.push({ linha: linhaPlanilha, motivo: `Loja "${codLojaRaw}" não encontrada.` })
          continue
        }

        let acaoId = nomeAcao ? acoesPorNome.get(normCodigo(nomeAcao)) : null
        let campanhaId = nomeCampanha ? campanhasPorNome.get(normCodigo(nomeCampanha)) : null

        if (nomeAcao && !acaoId) {
          erros.push({ linha: linhaPlanilha, motivo: `Ação "${nomeAcao}" não encontrada no sistema.` })
          continue
        }
        if (nomeCampanha && !campanhaId) {
          erros.push({ linha: linhaPlanilha, motivo: `Campanha "${nomeCampanha}" não encontrada no sistema.` })
          continue
        }

        const { data: brinde, error: errBrinde } = await supabase
          .from('brindes')
          .select('id')
          .eq('cod_boni', codBoni)
          .maybeSingle()

        if (errBrinde) {
          erros.push({ linha: linhaPlanilha, motivo: `Erro ao buscar brinde: ${errBrinde.message}` })
          continue
        }

        if (!brinde) {
          erros.push({ linha: linhaPlanilha, motivo: `Brinde ${codBoni} não encontrado no sistema.` })
          continue
        }

        const { error: errUpdate } = await supabase
          .from('brindes')
          .update({
            acao_id: acaoId || null,
            campanha_id: campanhaId || null
          })
          .eq('id', brinde.id)

        if (errUpdate) {
          erros.push({ linha: linhaPlanilha, motivo: `Erro ao atualizar vínculo: ${errUpdate.message}` })
          continue
        }

        sucessos++
      }

      setResultadoImportacaoVinculos({ sucessos, erros })

      if (sucessos > 0) toast.success(`${sucessos} vínculo(s) atualizado(s)!`)
      if (erros.length > 0) toast.error(`${erros.length} linha(s) com erro.`)

      if (erros.length === 0) {
        setModalImportarVinculosOpen(false);
      }

      await loadBrindes(false);
    } catch (error: any) {
      toast.error('Erro inesperado na importação de vínculos.')
    } finally {
      setSubmitting(false)
    }
  }

  // --- FILTROS E ORDENAÇÃO ---
  const dadosFiltrados = estoques
    .filter(item => {
      const termoBusca = busca.toLowerCase()
      const matchBusca =
        item.descricao?.toLowerCase().includes(termoBusca) ||
        item.cod_boni?.toLowerCase().includes(termoBusca) ||
        item.marca?.toLowerCase().includes(termoBusca) ||
        item.nome_loja?.toLowerCase().includes(termoBusca) ||
        item.cod_loja?.toLowerCase().includes(termoBusca)

      const setorItem = item.setor || item.campanha_setor || 'trade'
      const matchSetor = filtroSetor === 'todos' || setorItem === filtroSetor

      return matchBusca && matchSetor
    })
    .sort((a, b) => {
      let valA = a[sortColumn]
      let valB = b[sortColumn]

      if (sortColumn === 'saldo_loja') {
        valA = Number(valA) || 0
        valB = Number(valB) || 0
      } else {
        valA = String(valA || '').toUpperCase()
        valB = String(valB || '').toUpperCase()
      }

      if (valA < valB) return sortDirection === 'asc' ? -1 : 1
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1
      return 0
    })

  const isProximoVencimento = (validade: string) => {
    if (!validade) return false
    const dataValidade = new Date(validade)
    const seisMeses = new Date()
    seisMeses.setMonth(seisMeses.getMonth() + 6)
    return dataValidade <= seisMeses
  }

  const formatarData = (dataStr: string) => {
    if (!dataStr) return '-'
    return new Date(`${dataStr}T00:00:00`).toLocaleDateString('pt-BR')
  }

  const todasOpcoesVinc = vincTipo === 'acao'
    ? acoes.map(a => ({ value: a.id, label: a.nome }))
    : campanhas.map(c => ({ value: c.id, label: c.nome }))

  // Opções para o Novo Brinde
  const opcoesLojas = lojas.map(l => ({ value: String(l.id), label: `${l.cod_loja} - ${l.nome_loja}` }))
  const opcoesAcoes = acoes.map(a => ({ value: String(a.id), label: a.nome }))
  const opcoesCampanhas = campanhas.map(c => ({ value: String(c.id), label: c.nome }))

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-2 md:flex-row md:items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Gestão de Brindes</h1>
          <p className="text-muted-foreground text-sm">
            {isAdmin ? 'Visão geral por loja.' : 'Saldo de brindes da sua loja.'}
          </p>
        </div>
      </div>

      {isAdmin && (
        <div className="flex flex-col lg:flex-row gap-2 items-center bg-white p-2 rounded-lg border shadow-sm">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar brinde, marca ou loja..."
              className="pl-8"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>

          <Select value={filtroSetor} onValueChange={setFiltroSetor}>
            <SelectTrigger className="w-full lg:w-[130px]">
              <SelectValue placeholder="Setor" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos Setores</SelectItem>
              <SelectItem value="trade">Trade</SelectItem>
              <SelectItem value="marketing">Marketing</SelectItem>
            </SelectContent>
          </Select>

          <div className="flex gap-2 w-full lg:w-auto overflow-x-auto pb-1 lg:pb-0">
            <Button variant="outline" onClick={handleExportar} disabled={submitting} className="flex-1 lg:flex-none whitespace-nowrap">
              {submitting ? 'Gerando...' : <><Download className="h-4 w-4 mr-2" /> Exportar</>}
            </Button>

            <Button variant="outline" onClick={() => fileInputRef.current?.click()} className="flex-1 lg:flex-none whitespace-nowrap">
              <Upload className="h-4 w-4 mr-2" /> Importar Estoque
            </Button>
            <input
              type="file"
              accept=".xlsx, .xls, .csv"
              ref={fileInputRef}
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />

            <Button onClick={() => setModalVincularOpen(true)} className="flex-1 lg:flex-none bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap">
              <LinkIcon className="h-4 w-4 mr-2" /> Vincular Manual
            </Button>

            <div className="flex flex-col gap-1">
              <Button onClick={() => fileInputVinculosRef.current?.click()} className="bg-indigo-600 hover:bg-indigo-700 text-white whitespace-nowrap">
                <FileSpreadsheet className="h-4 w-4 mr-2" /> Importar Vínculos
              </Button>
              <input
                type="file"
                accept=".xlsx, .xls, .csv"
                ref={fileInputVinculosRef}
                style={{ display: 'none' }}
                onChange={handleFileVinculosChange}
              />
              <Button variant="link" size="sm" className="text-[10px] h-3 p-0 text-gray-500 hover:text-indigo-600" onClick={handleBaixarModeloVinculos}>
                Baixar planilha modelo
              </Button>
            </div>

            <Button onClick={() => setModalNovoOpen(true)} className="flex-1 lg:flex-none bg-pink-600 hover:bg-pink-700 whitespace-nowrap">
              <Plus className="mr-2 h-4 w-4" /> Novo Brinde
            </Button>
          </div>
        </div>
      )}

      {!isAdmin && (
        <div className="flex gap-2 items-center w-full sm:w-72">
          <div className="relative w-full">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar brinde..."
              className="pl-8"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
        </div>
      )}

      <Card className="overflow-hidden">
        <CardHeader className="py-4">
          <CardTitle className="text-base">Saldo Atual</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <Table className="w-full table-fixed">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[100px] px-2 cursor-pointer select-none hover:bg-gray-50" onClick={() => handleSort('cod_boni')}>
                      <div className="flex items-center">Cód. Boni {renderSortIcon('cod_boni')}</div>
                    </TableHead>
                    <TableHead className="w-[18%] px-2 cursor-pointer select-none hover:bg-gray-50" onClick={() => handleSort('descricao')}>
                      <div className="flex items-center">Descrição {renderSortIcon('descricao')}</div>
                    </TableHead>
                    <TableHead className="w-[10%] px-2 hidden md:table-cell">Marca</TableHead>
                    <TableHead className="w-[12%] px-2 cursor-pointer select-none hover:bg-gray-50" onClick={() => handleSort('cod_loja')}>
                      <div className="flex items-center">Loja {renderSortIcon('cod_loja')}</div>
                    </TableHead>
                    <TableHead className="w-[15%] px-2">Ação / Campanha</TableHead>
                    <TableHead className="w-[8%] px-2 hidden lg:table-cell">Setor</TableHead>
                    <TableHead className="w-[12%] px-2 hidden xl:table-cell">Período</TableHead>
                    <TableHead className="w-[10%] px-2 hidden sm:table-cell">Validade</TableHead>
                    <TableHead className="w-[60px] px-2 text-center cursor-pointer select-none hover:bg-gray-50" onClick={() => handleSort('saldo_loja')}>
                      <div className="flex items-center justify-center">Saldo {renderSortIcon('saldo_loja')}</div>
                    </TableHead>
                    <TableHead className="w-[100px] px-2 text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dadosFiltrados.map((item) => (
                    <TableRow key={item.estoque_id}>
                      {/* CORREÇÃO DO CÓD BONI AQUI */}
                      <TableCell className="font-medium px-2 py-3 text-sm">
                        <div 
                          className="truncate max-w-[90px]" 
                          title={item.cod_boni} // Mostra o texto completo ao passar o mouse
                        >
                          {item.cod_boni}
                        </div>
                      </TableCell>
                      
                      <TableCell className="px-2 py-3 text-sm break-words">{item.descricao}</TableCell>
                      <TableCell className="px-2 py-3 text-sm hidden md:table-cell">{item.marca}</TableCell>
                      <TableCell className="px-2 py-3">
                        <div className="flex flex-col">
                          <span className="text-xs font-mono bg-gray-100 px-1 py-0.5 rounded w-fit mb-1">{item.cod_loja}</span>
                          <span className="text-xs">{item.nome_loja}</span>
                        </div>
                      </TableCell>
                      <TableCell className="px-2 py-3 text-sm break-words">
                        {item.acao_nome ? (
                          <Badge variant="outline" className="bg-pink-50 text-pink-700 border-pink-200 whitespace-normal text-left text-xs">
                            {item.acao_nome}
                          </Badge>
                        ) : item.campanha_nome ? (
                          <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 whitespace-normal text-left text-xs">
                            {item.campanha_nome}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">Avulso</span>
                        )}
                      </TableCell>
                      <TableCell className="px-2 py-3 hidden lg:table-cell">
                        <span className="text-xs uppercase font-bold text-muted-foreground">
                          {item.setor || item.campanha_setor || 'Trade'}
                        </span>
                      </TableCell>
                      <TableCell className="px-2 py-3 text-xs text-muted-foreground hidden xl:table-cell">
                        <div className="flex items-center gap-1">
                          <CalendarDays className="h-3 w-3 shrink-0" />
                          <span>{item.acao_inicio ? `${formatarData(item.acao_inicio)} a ${formatarData(item.acao_fim)}` :
                            item.campanha_inicio ? `${formatarData(item.campanha_inicio)} a ${formatarData(item.campanha_fim)}` : '-'}</span>
                        </div>
                      </TableCell>
                      <TableCell className="px-2 py-3 hidden sm:table-cell">
                        <div className="flex flex-col gap-1">
                          <span className="text-xs">{formatarData(item.validade)}</span>
                          {isProximoVencimento(item.validade) && (
                            <Badge variant="destructive" className="text-[10px] uppercase w-fit">Vencendo</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="px-2 py-3 text-center font-bold">
                        {item.saldo_loja}
                      </TableCell>
                      <TableCell className="px-2 py-3 text-right">
                        {isAdmin ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            className="w-full text-xs"
                            onClick={() => {
                              setSelectedBrinde(item)
                              setFormAjuste({
                                tipo: 'entrada',
                                quantidade: 1,
                                observacao: '',
                                acao_id: item.acao_id || 'none',
                                campanha_id: item.campanha_id || 'none'
                              })
                              setModalGerenciarOpen(true)
                            }}
                          >
                            <Settings2 className="h-3 w-3 mr-1 hidden lg:inline" /> Gerenciar
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full text-xs"
                            onClick={() => {
                              setSelectedBrinde(item)
                              setQtdMovimentacao(1)
                              setModalBaixaOpen(true)
                            }}
                          >
                            Baixa
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {dadosFiltrados.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={10} className="text-center py-6 text-muted-foreground">
                        Nenhum brinde encontrado.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* MODAL: REGISTRAR BAIXA (Gerente) */}
      <Dialog open={modalBaixaOpen} onOpenChange={setModalBaixaOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar Baixa</DialogTitle>
          </DialogHeader>
          {selectedBrinde && (
            <div className="grid gap-4 py-4">
              <div className="space-y-1">
                <p className="text-sm font-medium">{selectedBrinde.descricao}</p>
                <p className="text-sm text-muted-foreground">Saldo atual: {selectedBrinde.saldo_loja} un.</p>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="qtd" className="text-right">Qtd. Utilizada</Label>
                <Input
                  id="qtd"
                  type="number"
                  min="1"
                  max={selectedBrinde.saldo_loja}
                  value={qtdMovimentacao}
                  onChange={(e) => setQtdMovimentacao(Number(e.target.value))}
                  className="col-span-3"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalBaixaOpen(false)}>Cancelar</Button>
            <Button onClick={handleRegistrarBaixa} disabled={submitting}>
              {submitting ? 'Salvando...' : 'Confirmar Baixa'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: GERENCIAR (Admin) */}
      <Dialog open={modalGerenciarOpen} onOpenChange={setModalGerenciarOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Ajustar Estoque: {selectedBrinde?.descricao}</DialogTitle>
            <DialogDescription>
              Altere o saldo deste brinde na loja.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            <div className="bg-gray-50 p-3 rounded-md text-center">
              <p className="text-xs text-muted-foreground">Saldo Atual na Loja ({selectedBrinde?.cod_loja})</p>
              <p className="text-2xl font-bold text-pink-600">{selectedBrinde?.saldo_loja} un.</p>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Tipo de Ajuste de Saldo</Label>
                <Select value={formAjuste.tipo} onValueChange={(v) => setFormAjuste({...formAjuste, tipo: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="entrada">Adicionar (Entrada de Brinde)</SelectItem>
                    <SelectItem value="baixa">Remover (Perda / Vencimento)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Quantidade</Label>
                  <Input
                    type="number"
                    min="1"
                    value={formAjuste.quantidade}
                    onChange={(e) => setFormAjuste({...formAjuste, quantidade: Number(e.target.value)})}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Motivo (Opcional)</Label>
                  <Input
                    placeholder="Ex: Reposição, Avaria..."
                    value={formAjuste.observacao}
                    onChange={(e) => setFormAjuste({...formAjuste, observacao: e.target.value})}
                  />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="flex justify-between sm:justify-between w-full">
            <Button variant="outline" onClick={() => setModalGerenciarOpen(false)}>Fechar</Button>
            <Button onClick={handleAjustarEstoque} disabled={submitting} className="bg-pink-600">
              {submitting ? 'Processando...' : 'Confirmar Ajuste'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: VINCULAR BRINDES MANUALMENTE */}
      <Dialog open={modalVincularOpen} onOpenChange={setModalVincularOpen}>
        <DialogContent className="max-w-4xl h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <LinkIcon className="h-5 w-5 text-blue-600" />
              Vincular Brindes em Massa (Manual)
            </DialogTitle>
            <DialogDescription>
              Selecione o tipo, busque a Ação/Campanha e marque os brindes que deseja vincular.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col md:flex-row gap-4 py-2 border-b pb-4">
            <div className="w-full md:w-[200px] space-y-2">
              <Label>Tipo de Vínculo</Label>
              <Select
                value={vincTipo}
                onValueChange={(v) => {
                  setVincTipo(v);
                  setVincIdSelecionado('');
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="acao">Ação</SelectItem>
                  <SelectItem value="campanha">Campanha</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 space-y-2">
              <Label>Pesquisar {vincTipo === 'acao' ? 'Ação' : 'Campanha'}</Label>
              <SearchableSelect
                options={todasOpcoesVinc}
                value={vincIdSelecionado}
                onChange={setVincIdSelecionado}
                placeholder={`Digite para buscar a ${vincTipo}...`}
              />
            </div>
          </div>

          <div className="flex-1 overflow-auto border rounded-md mt-2">
            <Table>
              <TableHeader className="sticky top-0 bg-white z-10">
                <TableRow>
                  <TableHead className="w-[50px]"></TableHead>
                  <TableHead>Cód. Boni</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Loja</TableHead>
                  <TableHead>Vínculo Atual</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dadosFiltrados.map((item) => (
                  <TableRow key={item.estoque_id}>
                    <TableCell>
                      <Checkbox
                        checked={brindesSelecionadosParaVincular.includes(item.estoque_id)}
                        onCheckedChange={() => handleToggleBrindeVincular(item.estoque_id)}
                      />
                    </TableCell>
                    <TableCell className="font-medium">{item.cod_boni}</TableCell>
                    <TableCell>{item.descricao}</TableCell>
                    <TableCell>{item.cod_loja} - {item.nome_loja}</TableCell>
                    <TableCell>
                      {item.acao_nome ? (
                        <Badge variant="outline" className="bg-pink-50 text-pink-700 border-pink-200">{item.acao_nome}</Badge>
                      ) : item.campanha_nome ? (
                        <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">{item.campanha_nome}</Badge>
                      ) : (
                        <span className="text-muted-foreground text-xs">Avulso</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <DialogFooter className="mt-4">
            <div className="flex-1 text-sm text-muted-foreground flex items-center">
              {brindesSelecionadosParaVincular.length} brinde(s) selecionado(s)
            </div>
            <Button variant="outline" onClick={() => setModalVincularOpen(false)}>Cancelar</Button>
            <Button onClick={handleSalvarVinculos} disabled={submitting || brindesSelecionadosParaVincular.length === 0 || !vincIdSelecionado} className="bg-blue-600 text-white">
              {submitting ? 'Vinculando...' : 'Aplicar Vínculo'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: NOVO BRINDE (Admin) */}
      <Dialog open={modalNovoOpen} onOpenChange={setModalNovoOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Cadastrar Novo Brinde</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
            <div className="space-y-2">
              <Label>Cód. Boni *</Label>
              <Input value={formBrinde.cod_boni} onChange={e => setFormBrinde({...formBrinde, cod_boni: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>Marca</Label>
              <Input value={formBrinde.marca} onChange={e => setFormBrinde({...formBrinde, marca: e.target.value})} />
            </div>
            <div className="col-span-2 space-y-2">
              <Label>Descrição *</Label>
              <Input value={formBrinde.descricao} onChange={e => setFormBrinde({...formBrinde, descricao: e.target.value})} />
            </div>

            <div className="space-y-2">
              <Label>Loja de Destino *</Label>
              <SearchableSelect
                options={opcoesLojas}
                value={formBrinde.loja_id}
                onChange={v => setFormBrinde({...formBrinde, loja_id: v})}
                placeholder="Selecione a loja..."
              />
            </div>
            <div className="space-y-2">
              <Label>Qtd. Inicial na Loja</Label>
              <Input type="number" min="0" value={formBrinde.quantidade} onChange={e => setFormBrinde({...formBrinde, quantidade: Number(e.target.value)})} />
            </div>

            <div className="space-y-2">
              <Label>Vincular a Ação</Label>
              <SearchableSelect
                options={opcoesAcoes}
                value={formBrinde.acao_id}
                onChange={v => setFormBrinde({...formBrinde, acao_id: v, campanha_id: ''})}
                placeholder="Nenhuma"
              />
            </div>
            <div className="space-y-2">
              <Label>Vincular a Campanha</Label>
              <SearchableSelect
                options={opcoesCampanhas}
                value={formBrinde.campanha_id}
                onChange={v => setFormBrinde({...formBrinde, campanha_id: v, acao_id: ''})}
                placeholder="Nenhuma"
              />
            </div>

            <div className="space-y-2">
              <Label>Validade</Label>
              <Input type="date" value={formBrinde.validade} onChange={e => setFormBrinde({...formBrinde, validade: e.target.value})} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalNovoOpen(false)}>Cancelar</Button>
            <Button onClick={handleSalvarNovoBrinde} disabled={submitting} className="bg-pink-600">
              {submitting ? 'Salvando...' : 'Salvar Brinde'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE IMPORTAÇÃO DE ESTOQUE */}
      <Dialog open={modalImportarOpen} onOpenChange={setModalImportarOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-green-600" />
              Pré-visualização da Importação de Estoque
            </DialogTitle>
            <DialogDescription>
              Confira os dados lidos da planilha antes de salvar no sistema.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[60vh] overflow-auto border rounded-md">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cód. Boni</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Marca</TableHead>
                  <TableHead>Loja</TableHead>
                  <TableHead>Saldo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dadosImportacao.map((row: any, idx) => (
                  <TableRow key={idx}>
                    <TableCell>{row['Cód. Boni']}</TableCell>
                    <TableCell>{row['Descrição']}</TableCell>
                    <TableCell>{row['Marca']}</TableCell>
                    <TableCell>{row['Loja'] ?? row['Cód. Loja'] ?? row['COD LOJA'] ?? row['cod_loja']}</TableCell>
                    <TableCell>{row['Saldo Loja']}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {resultadoImportacao && (
            <div className="rounded-md border p-3 text-sm space-y-2 max-h-48 overflow-auto">
              <p className="font-medium">
                {resultadoImportacao.sucessos} importado(s) com sucesso
                {resultadoImportacao.erros.length > 0 && ` · ${resultadoImportacao.erros.length} erro(s)`}
              </p>
              {resultadoImportacao.erros.length > 0 && (
                <ul className="list-disc pl-5 text-red-600 space-y-1">
                  {resultadoImportacao.erros.map((e, idx) => (
                    <li key={idx}>Linha {e.linha}: {e.motivo}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setModalImportarOpen(false)}>Fechar</Button>
            <Button onClick={confirmarImportacao} disabled={submitting} className="bg-green-600 hover:bg-green-700">
              {submitting ? 'Processando...' : 'Confirmar e Salvar no Banco'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE IMPORTAÇÃO DE VÍNCULOS POR PLANILHA */}
      <Dialog open={modalImportarVinculosOpen} onOpenChange={setModalImportarVinculosOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <LinkIcon className="h-5 w-5 text-indigo-600" />
              Pré-visualização de Vínculos (Planilha)
            </DialogTitle>
            <DialogDescription>
              O sistema vai buscar as Ações/Campanhas pelos nomes exatos preenchidos.
              <br />
              <Button variant="link" size="sm" className="p-0 h-auto text-indigo-600" onClick={handleBaixarModeloVinculos}>
                Baixar planilha modelo novamente
              </Button>
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[60vh] overflow-auto border rounded-md">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cód. Boni</TableHead>
                  <TableHead>Cód. Loja</TableHead>
                  <TableHead>Nome da Ação</TableHead>
                  <TableHead>Nome da Campanha</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dadosImportacaoVinculos.map((row: any, idx) => (
                  <TableRow key={idx}>
                    <TableCell>{row['Cód. Boni']}</TableCell>
                    <TableCell>{row['Cód. Loja'] ?? row['Loja'] ?? row['cod_loja']}</TableCell>
                    <TableCell>{row['Nome da Ação'] ?? row['Ação']}</TableCell>
                    <TableCell>{row['Nome da Campanha'] ?? row['Campanha']}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {resultadoImportacaoVinculos && (
            <div className="rounded-md border p-3 text-sm space-y-2 max-h-48 overflow-auto">
              <p className="font-medium">
                {resultadoImportacaoVinculos.sucessos} vínculo(s) atualizado(s)
                {resultadoImportacaoVinculos.erros.length > 0 && ` · ${resultadoImportacaoVinculos.erros.length} erro(s)`}
              </p>
              {resultadoImportacaoVinculos.erros.length > 0 && (
                <ul className="list-disc pl-5 text-red-600 space-y-1">
                  {resultadoImportacaoVinculos.erros.map((e, idx) => (
                    <li key={idx}>Linha {e.linha}: {e.motivo}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setModalImportarVinculosOpen(false)}>Fechar</Button>
            <Button onClick={confirmarImportacaoVinculos} disabled={submitting} className="bg-indigo-600 hover:bg-indigo-700 text-white">
              {submitting ? 'Processando...' : 'Confirmar Vínculos'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  )
}
