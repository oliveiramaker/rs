import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase, money } from './lib'
import { Camera, Plus, Trash2, Upload, X } from 'lucide-react'

type Props = {
  orderId: string | null
  clients: { id: string; client_type?: string; name: string; document?: string|null; phone?: string|null; email?: string|null; whatsapp?: string|null; address?: string|null; address_number?: string|null; address_complement?: string|null; neighborhood?: string|null; city?: string|null; state?: string|null; postal_code?: string|null }[]
  userId: string
  onClose: () => void
  onSaved: () => void
}
type Material = { id?: string; description: string; quantity: string; unit: string; unit_value: string }
type Photo = { id: string; storage_path: string; category: string; caption: string | null }
const blankMaterial = (): Material => ({ description: '', quantity: '1', unit: 'un', unit_value: '0' })
const asDate = (v?: string | null) => v ? v.slice(0, 10) : ''
const asTime = (v?: string | null) => v ? v.slice(0, 5) : ''

export default function WorkOrderEditor({ orderId, clients, userId, onClose, onSaved }: Props) {
  const [form, setForm] = useState<any>({ client_id: '', title: '', description: '', status: 'aberta', priority: 'normal', call_date: asDate(new Date().toISOString()), attended_at: '', customer_contact: '', equipment_name: '', situation_found: '', services_executed: '', service_started_time: '', service_finished_time: '', payment_method: '', customer_signature: '', assigned_to: '', total_value: '0', internal_notes: '' })
  const [materials, setMaterials] = useState<Material[]>([blankMaterial()])
  const [photos, setPhotos] = useState<Photo[]>([])
  const [files, setFiles] = useState<{ file: File; category: string; caption: string }[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!orderId || !supabase) return
    void (async () => {
      const { data, error } = await supabase.from('work_orders').select('*').eq('id', orderId).single()
      if (error || !data) { setError(error?.message || 'Não foi possível carregar a ordem.'); return }
      setForm({ ...data, call_date: asDate(data.call_date), attended_at: asDate(data.attended_at), service_started_time: asTime(data.service_started_time), service_finished_time: asTime(data.service_finished_time), total_value: String(data.total_value ?? 0), assigned_to: data.assigned_to || '' })
      const [m, p] = await Promise.all([
        supabase.from('work_order_materials').select('*').eq('work_order_id', orderId).order('created_at'),
        supabase.from('work_order_photos').select('*').eq('work_order_id', orderId).order('created_at')
      ])
      if (m.data?.length) setMaterials(m.data.map(x => ({ id: x.id, description: x.description, quantity: String(x.quantity), unit: x.unit, unit_value: String(x.unit_value) })))
      if (p.data) setPhotos(p.data as Photo[])
    })()
  }, [orderId])
  const set = (key: string, value: any) => setForm((old: any) => ({ ...old, [key]: value }))
  const addFiles = (list: FileList | null, category: string) => {
    if (!list) return
    setFiles(old => [...old, ...Array.from(list).filter(f => f.type.startsWith('image/')).map(file => ({ file, category, caption: '' }))])
  }
  async function save(e?: FormEvent, printAfter = false) {
    e?.preventDefault()
    if (!supabase) return
    const printWindow = printAfter ? window.open('', '_blank') : null
    if (printAfter && !printWindow) { setError('Permita pop-ups para gerar o PDF da ordem de serviço.'); return }
    setBusy(true); setError('')
    try {
      const payload = {
        client_id: form.client_id, title: form.title, description: form.description || null,
        status: form.status, priority: form.priority, call_date: form.call_date || null,
        attended_at: form.attended_at || null, customer_contact: form.customer_contact || null,
        situation_found: form.situation_found || null, services_executed: form.services_executed || null,
        service_started_time: form.service_started_time || null, service_finished_time: form.service_finished_time || null,
        payment_method: form.payment_method || null, customer_signature: form.customer_signature || null,
        total_value: Number(form.total_value) || 0, internal_notes: form.internal_notes || null,
        started_at: form.service_started_time ? new Date().toISOString() : null,
        created_by: userId
      }
      let id = orderId
      if (id) {
        const { error } = await supabase.from('work_orders').update(payload).eq('id', id)
        if (error) throw error
      } else {
        const { data, error } = await supabase.from('work_orders').insert(payload).select('id').single()
        if (error) throw error
        id = data.id
      }
      const { error: deleteError } = await supabase.from('work_order_materials').delete().eq('work_order_id', id)
      if (deleteError) throw deleteError
      const rows = materials.filter(m => m.description.trim()).map(m => ({ work_order_id: id, description: m.description.trim(), quantity: Number(m.quantity) || 1, unit: m.unit || 'un', unit_value: Number(m.unit_value) || 0 }))
      if (rows.length) { const { error } = await supabase.from('work_order_materials').insert(rows); if (error) throw error }
      if (printAfter) {
        const client = clients.find(c => c.id === form.client_id)
        if (!client) throw new Error('Selecione um cliente para gerar o PDF.')
        const { data: orderInfo, error: orderInfoError } = await supabase.from('work_orders').select('code').eq('id', id).single()
        if (orderInfoError) throw orderInfoError
        const escapeHtml = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]!))
        const materialRows = rows.map(m => `<tr><td>${escapeHtml(m.description)}</td><td>${escapeHtml(m.quantity)} ${escapeHtml(m.unit)}</td><td>${money(m.unit_value)}</td><td>${money(m.quantity*m.unit_value)}</td></tr>`).join('')
        const clientAddress = [client.address, client.address_number, client.address_complement, client.neighborhood, client.city, client.state, client.postal_code].filter(Boolean).join(', ')
        const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ordem de Serviço #${escapeHtml(orderInfo.code)}</title><style>
        @page{size:A4;margin:13mm}*{box-sizing:border-box}body{font:11px Arial,sans-serif;color:#182b3c;margin:0}h1{font-size:20px;margin:0}h2{font-size:12px;margin:0 0 8px;text-transform:uppercase;color:#25435d}p{margin:4px 0;line-height:1.4}.header{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #bd8b35;padding-bottom:12px;margin-bottom:14px}.brand{font-size:22px;font-weight:800;color:#17334b}.brand small{display:block;font-size:9px;letter-spacing:2px}.osnum{text-align:right}.osnum strong{font-size:18px}.section{border:1px solid #ccd5dd;border-radius:5px;padding:9px;margin:9px 0;break-inside:avoid}.grid{display:grid;grid-template-columns:1fr 1fr;gap:7px 18px}.field b{display:block;font-size:9px;color:#607182;text-transform:uppercase;margin-bottom:2px}.field span{white-space:pre-wrap;display:block;min-height:13px}.wide{grid-column:1/-1}table{width:100%;border-collapse:collapse;font-size:10px}th,td{border:1px solid #ccd5dd;padding:6px;text-align:left}th{background:#eef2f5}.total{text-align:right;font-size:15px;font-weight:bold;margin-top:9px}.signatures{display:grid;grid-template-columns:1fr 1fr;gap:35px;margin-top:42px;break-inside:avoid}.sign{border-top:1px solid #33495d;text-align:center;padding-top:7px}.footer{font-size:9px;text-align:center;color:#607182;margin-top:15px}@media print{button{display:none}}</style></head><body>
        <div class="header"><div class="brand">RS<small>ELETROTÉCNICA</small></div><div class="osnum"><h1>ORDEM DE SERVIÇO</h1><strong>OS #${escapeHtml(orderInfo.code)}</strong><p>Relatório de atendimento técnico</p></div></div>
        <div class="section"><h2>Dados do cliente</h2><div class="grid"><div class="field"><b>Cliente / Razão social</b><span>${escapeHtml(client.name)}</span></div><div class="field"><b>CPF / CNPJ</b><span>${escapeHtml(client.document)}</span></div><div class="field"><b>Telefone</b><span>${escapeHtml(client.phone)}</span></div><div class="field"><b>E-mail</b><span>${escapeHtml(client.email)}</span></div><div class="field wide"><b>Endereço</b><span>${escapeHtml(clientAddress)}</span></div></div></div>
        <div class="section"><h2>Dados do atendimento</h2><div class="grid"><div class="field"><b>Equipamento / serviço</b><span>${escapeHtml(form.title)}</span></div><div class="field"><b>Contato no local</b><span>${escapeHtml(form.customer_contact)}</span></div><div class="field"><b>Data do chamado</b><span>${escapeHtml(form.call_date)}</span></div><div class="field"><b>Data do atendimento</b><span>${escapeHtml(form.attended_at)}</span></div><div class="field"><b>Início</b><span>${escapeHtml(form.service_started_time)}</span></div><div class="field"><b>Término</b><span>${escapeHtml(form.service_finished_time)}</span></div></div></div>
        <div class="section"><h2>Diagnóstico e execução</h2><div class="field"><b>Situação encontrada</b><span>${escapeHtml(form.situation_found)}</span></div><div class="field" style="margin-top:8px"><b>Serviços executados</b><span>${escapeHtml(form.services_executed)}</span></div></div>
        <div class="section"><h2>Peças e materiais</h2><table><thead><tr><th>Descrição</th><th>Quantidade</th><th>Valor unitário</th><th>Total</th></tr></thead><tbody>${materialRows || '<tr><td colspan="4">Nenhuma peça/material informado.</td></tr>'}</tbody></table><div class="total">Valor total da OS: ${money(Number(form.total_value)||0)}</div><p>Forma de pagamento: ${escapeHtml(form.payment_method)}</p></div>
        <div class="section"><h2>Observações</h2><p>${escapeHtml(form.internal_notes)}</p></div>
        <div class="signatures"><div class="sign">Assinatura do cliente / responsável<br>Nome: __________________________________</div><div class="sign">Assinatura do técnico responsável<br>Nome: __________________________________</div></div>
        <div class="footer">RS Eletrotécnica · (11) 93949-9304 · rseletrotecnica13@gmail.com</div>
        <script>window.onload=()=>setTimeout(()=>window.print(),300)</script></body></html>`
        printWindow!.document.open(); printWindow!.document.write(html); printWindow!.document.close()
      }
      for (const item of files) {
        const ext = item.file.name.split('.').pop()?.toLowerCase() || 'jpg'
        const path = `${id}/${crypto.randomUUID()}.${ext}`
        const { error: uploadError } = await supabase.storage.from('work-order-photos').upload(path, item.file, { contentType: item.file.type, upsert: false })
        if (uploadError) throw uploadError
        const { error: photoError } = await supabase.from('work_order_photos').insert({ work_order_id: id, storage_path: path, category: item.category, caption: item.caption || null })
        if (photoError) throw photoError
      }
      onSaved(); if (!printAfter) onClose()
    } catch (err: any) { setError(err?.message || 'Erro ao salvar a ordem de serviço.') }
    finally { setBusy(false) }
  }
  const totalMaterials = materials.reduce((sum, m) => sum + (Number(m.quantity) || 0) * (Number(m.unit_value) || 0), 0)
  const publicUrl = (path: string) => supabase!.storage.from('work-order-photos').getPublicUrl(path).data.publicUrl
  return <div className="os-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <section className="os-editor">
      <header className="os-editor-head"><div><span className="eyebrow">RELATÓRIO DE VISITA TÉCNICA</span><h2>{orderId ? `Editar OS #${orderId.slice(0, 8)}` : 'Nova ordem de serviço'}</h2></div><button type="button" className="icon-btn" onClick={onClose}><X/></button></header>
      <form onSubmit={e=>void save(e)}>
        <div className="os-section"><h3>1. Dados do atendimento</h3><div className="os-grid">
          <label>Cliente<select required value={form.client_id} onChange={e=>set('client_id',e.target.value)}><option value="">Selecione</option>{clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label>Equipamento / máquina<input value={form.title} required onChange={e=>set('title',e.target.value)} placeholder="Ex.: Painel elétrico da máquina"/></label>
          <label>Telefone / contato<input value={form.customer_contact || ''} onChange={e=>set('customer_contact',e.target.value)}/></label>
          <label>Data do chamado<input type="date" value={form.call_date || ''} onChange={e=>set('call_date',e.target.value)}/></label>
          <label>Data do atendimento<input type="date" value={form.attended_at || ''} onChange={e=>set('attended_at',e.target.value)}/></label>
          <label>Prioridade<select value={form.priority} onChange={e=>set('priority',e.target.value)}><option value="baixa">Baixa</option><option value="normal">Normal</option><option value="alta">Alta</option><option value="urgente">Urgente</option></select></label>
        </div></div>
        <div className="os-section"><h3>2. Diagnóstico e execução</h3><label>Resumo / descrição do serviço<input value={form.description || ''} onChange={e=>set('description',e.target.value)} placeholder="Descrição breve"/></label><label>Situação encontrada<textarea rows={3} value={form.situation_found || ''} onChange={e=>set('situation_found',e.target.value)} placeholder="Relate o problema identificado..."/></label><label>Serviços executados<textarea rows={4} value={form.services_executed || ''} onChange={e=>set('services_executed',e.target.value)} placeholder="Descreva os serviços realizados..."/></label>
          <div className="os-grid"><label>Início do serviço<input type="time" value={form.service_started_time || ''} onChange={e=>set('service_started_time',e.target.value)}/></label><label>Término do serviço<input type="time" value={form.service_finished_time || ''} onChange={e=>set('service_finished_time',e.target.value)}/></label><label>Status<select value={form.status} onChange={e=>set('status',e.target.value)}><option value="aberta">Aberta</option><option value="em_andamento">Em andamento</option><option value="aguardando_pecas">Aguardando peças</option><option value="concluida">Concluída</option><option value="cancelada">Cancelada</option></select></label></div>
        </div>
        <div className="os-section"><div className="os-section-title"><h3>3. Peças utilizadas</h3><button type="button" className="outline-btn" onClick={()=>setMaterials(old=>[...old,blankMaterial()])}><Plus size={14}/> Adicionar peça</button></div>
          {materials.map((m,i)=><div className="material-row" key={i}><input aria-label="Descrição da peça" placeholder="Descrição da peça" value={m.description} onChange={e=>setMaterials(old=>old.map((x,j)=>j===i?{...x,description:e.target.value}:x))}/><input aria-label="Quantidade" type="number" min="0.001" step="0.001" placeholder="Qtd." value={m.quantity} onChange={e=>setMaterials(old=>old.map((x,j)=>j===i?{...x,quantity:e.target.value}:x))}/><input aria-label="Unidade" placeholder="Un." value={m.unit} onChange={e=>setMaterials(old=>old.map((x,j)=>j===i?{...x,unit:e.target.value}:x))}/><input aria-label="Valor unitário" type="number" min="0" step="0.01" placeholder="R$ unit." value={m.unit_value} onChange={e=>setMaterials(old=>old.map((x,j)=>j===i?{...x,unit_value:e.target.value}:x))}/><button type="button" className="icon-btn danger" onClick={()=>setMaterials(old=>old.filter((_,j)=>j!==i))}><Trash2 size={16}/></button></div>)}
          <div className="os-total">Subtotal das peças: <b>{money(totalMaterials)}</b></div>
        </div>
        <div className="os-section"><h3>4. Fotos do atendimento</h3><p className="os-help">Adicione fotos do antes, depois ou registros gerais. Também é possível enviar apenas um registro, sem classificar como antes/depois.</p>
          <div className="photo-upload-grid">{[['antes','Foto do antes'],['depois','Foto do depois'],['registro','Registro fotográfico']].map(([kind,label])=><label className="photo-upload" key={kind}><Camera/><b>{label}</b><span><Upload size={13}/> Selecionar imagens</span><input type="file" accept="image/*" multiple onChange={e=>addFiles(e.target.files,kind)}/></label>)}</div>
          {(photos.length>0 || files.length>0) && <div className="photo-list">{photos.map(p=><div className="photo-thumb" key={p.id}><img src={publicUrl(p.storage_path)} alt={p.caption || p.category}/><span>{p.category}</span></div>)}{files.map((p,i)=><div className="photo-thumb" key={i}><img src={URL.createObjectURL(p.file)} alt={p.file.name}/><span>{p.category} · nova</span><button type="button" onClick={()=>setFiles(old=>old.filter((_,j)=>j!==i))}>×</button></div>)}</div>}
        </div>
        <div className="os-section"><h3>5. Valores e encerramento</h3><div className="os-grid"><label>Valor total (R$)<input type="number" min="0" step="0.01" value={form.total_value} onChange={e=>set('total_value',e.target.value)}/></label><label>Forma de pagamento<input value={form.payment_method || ''} onChange={e=>set('payment_method',e.target.value)} placeholder="Pix, dinheiro, cartão..."/></label><label>Assinatura / nome do cliente<input value={form.customer_signature || ''} onChange={e=>set('customer_signature',e.target.value)} placeholder="Nome do responsável pelo aceite"/></label></div><label>Observações internas<textarea rows={2} value={form.internal_notes || ''} onChange={e=>set('internal_notes',e.target.value)}/></label></div>
        {error && <div className="alert">{error}</div>}
        <footer className="os-editor-footer"><button type="button" className="outline-btn" onClick={onClose}>Cancelar</button><button type="button" className="outline-btn" disabled={busy} onClick={()=>void save(undefined,true)}>{busy?'Processando...':'Gerar PDF para assinatura'}</button><button className="primary-btn" disabled={busy}>{busy?'Salvando...':'Salvar ordem de serviço'}</button></footer>
      </form>
    </section>
  </div>
}
