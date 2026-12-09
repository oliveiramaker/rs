import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase, money } from './lib'
import { Camera, Plus, Trash2, Upload, X } from 'lucide-react'

type Props = {
  orderId: string | null
  clients: { id: string; name: string }[]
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
  async function save(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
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
      for (const item of files) {
        const ext = item.file.name.split('.').pop()?.toLowerCase() || 'jpg'
        const path = `${id}/${crypto.randomUUID()}.${ext}`
        const { error: uploadError } = await supabase.storage.from('work-order-photos').upload(path, item.file, { contentType: item.file.type, upsert: false })
        if (uploadError) throw uploadError
        const { error: photoError } = await supabase.from('work_order_photos').insert({ work_order_id: id, storage_path: path, category: item.category, caption: item.caption || null })
        if (photoError) throw photoError
      }
      onSaved(); onClose()
    } catch (err: any) { setError(err?.message || 'Erro ao salvar a ordem de serviço.') }
    finally { setBusy(false) }
  }
  const totalMaterials = materials.reduce((sum, m) => sum + (Number(m.quantity) || 0) * (Number(m.unit_value) || 0), 0)
  const publicUrl = (path: string) => supabase!.storage.from('work-order-photos').getPublicUrl(path).data.publicUrl
  return <div className="os-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <section className="os-editor">
      <header className="os-editor-head"><div><span className="eyebrow">RELATÓRIO DE VISITA TÉCNICA</span><h2>{orderId ? `Editar OS #${orderId.slice(0, 8)}` : 'Nova ordem de serviço'}</h2></div><button type="button" className="icon-btn" onClick={onClose}><X/></button></header>
      <form onSubmit={save}>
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
        <footer className="os-editor-footer"><button type="button" className="outline-btn" onClick={onClose}>Cancelar</button><button className="primary-btn" disabled={busy}>{busy?'Salvando...':'Salvar ordem de serviço'}</button></footer>
      </form>
    </section>
  </div>
}
