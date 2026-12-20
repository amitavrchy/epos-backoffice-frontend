import { useEffect, useState } from 'react'
import { api, type Row } from '../lib/api'
import { invalidate } from '../lib/lookups'
import { Field, Notice } from '../components/ui'
import { useForm, type FieldSpec } from '../lib/form'
import { ResourcePage } from '../components/ResourcePage'

const COMPANY: FieldSpec[] = [
 {key:'measurementsEnabled',label:'Enable scales and measurements',type:'bool',group:'Company'},
 {key:'tippingEnabled',label:'Enable tipping',type:'bool',group:'Company'},
 {key:'cashDiscountEnabled',label:'Labs · US cash discount on full cash settlement',type:'bool',group:'Banking'},
 {key:'cashDiscountFixed',label:'Fixed discount',type:'money',group:'Banking',required:true},
 {key:'cashDiscountPercent',label:'Percentage discount',type:'number',group:'Banking',required:true},
 {key:'postTaxDiscounts',label:'Apply manual discounts after tax',type:'bool',group:'Tax'},
 {key:'ebtAuthorized',label:'US business has FNS authorisation (EBT simulation only)',type:'bool',group:'Banking'},
 {key:'ageChecksEnabled',label:'Labs · Verify customer age on restricted items',type:'bool',group:'Company'},
 {key:'timezone',label:'Business time zone (e.g. Europe/London)',type:'text',group:'Company',required:true},
 {key:'callerIdEnabled',label:'Caller ID on tills (needs a caller ID unit on the device bridge)',type:'bool',group:'Company'},
 {key:'payoutSchedule',label:'Card payouts',type:'select',group:'Payments',options:[{value:'standard',label:'Standard (2 business days)'},{value:'next_day',label:'Next day (US only)'}]},
 {key:'payoutAccountLast4',label:'Payout account (last 4 digits only)',type:'text',group:'Payments'},
 {key:'troncMethod',label:'Tronc: share gratuities by',type:'select',group:'Payments',options:[{value:'hours',label:'Hours clocked'},{value:'equal',label:'Equal shares'}]},
 {key:'troncIncludeServiceCharge',label:'Tronc: include service charge in the pool',type:'bool',group:'Payments'},
 {key:'invoicePrefix',label:'Invoice number prefix',type:'text',group:'Invoices'},
 {key:'invoiceTermsDays',label:'Invoice payment terms (days)',type:'int',group:'Invoices'},
 {key:'loyaltyEnabled',label:'Enable loyalty and credit notes',type:'bool',group:'Loyalty'},
 {key:'minimumPoints',label:'Minimum points to redeem',type:'int',group:'Loyalty',required:true},
 {key:'pointValue',label:'Value per point',type:'money',group:'Loyalty',required:true},
 {key:'qualifyingSpend',label:'Qualifying spend',type:'money',group:'Loyalty',required:true},
 {key:'pointsPerSpend',label:'Points per qualifying spend',type:'int',group:'Loyalty',required:true},
 {key:'proRata',label:'Pro-rate partial qualifying spend',type:'bool',group:'Loyalty'},
  { key: 'name', label: 'Company name', type: 'text', required: true, group: 'Company' },
  { key: 'taxNumber', label: 'Tax number', type: 'text', group: 'Company' },
  { key: 'currency', label: 'Currency (ISO code)', type: 'text', group: 'Company' },
  { key: 'address1', label: 'Address 1', type: 'text', group: 'Company' },
  { key: 'address2', label: 'Address 2', type: 'text', group: 'Company' },
  { key: 'town', label: 'Town', type: 'text', group: 'Company' },
  { key: 'postCode', label: 'Post code', type: 'text', group: 'Company' },
  { key: 'phone', label: 'Phone', type: 'text', group: 'Company' },
  { key: 'email', label: 'Email', type: 'email', group: 'Company' },
  { key: 'isSalePriceIncTax', label: 'Sale prices include tax (default for new products)', type: 'bool', group: 'Tax' },
  { key: 'isEatOutPriceIncTax', label: 'Eat out prices include tax', type: 'bool', group: 'Tax' },
  { key: 'isCostPriceIncTax', label: 'Cost prices include tax', type: 'bool', group: 'Tax' },
  { key: 'showIncExcTaxOption', label: "Show Inc/Exc Tax option on the till", type: 'bool', group: 'Tax' },
  { key: 'serviceChargePercentage', label: 'Service charge %', type: 'number', group: 'Tax', help: 'Added to eat-in sales. Staff need "Disable service charge" to remove it.' },
  { key: 'serviceChargeCoversThreshold', label: 'Service charge only from this many covers', type: 'int', group: 'Tax', help: '0 = every eat-in sale.' },
  {key:'mustOrderOnTab',label:'Require a tab before sending orders',type:'bool',group:'Tax'},
  { key: 'setCoversOnTablePlan', label: 'Ask for covers when opening a table', type: 'bool', group: 'Tax' },
]

const RECEIPT: FieldSpec[] = [
  { key: 'displayName', label: 'Display name', type: 'text' },
  { key: 'taxNumber', label: 'Tax number on receipt', type: 'text' },
  { key: 'message', label: 'Receipt message', type: 'textarea' },
  { key: 'footerMessage', label: 'Footer message', type: 'textarea' },
  { key: 'refundDays', label: 'Refund days', type: 'int' },
  { key: 'showTaxBreakdown', label: 'Show tax breakdown', type: 'bool' },
  { key: 'printBarcode', label: 'Print receipt barcode (for refunds)', type: 'bool' },
  { key: 'groupItems', label: 'Group identical items', type: 'bool' },
  { key: 'showItemNotes', label: 'Show item notes', type: 'bool' },
  { key: 'showCustomerAddress', label: 'Show customer address', type: 'bool' },
  { key: 'emailReceipt', label: 'Offer email receipt', type: 'bool' },
  { key: 'printReceiptAfterEachTransaction', label: 'Print a receipt after each transaction', type: 'bool' },
  {key:'feedbackQr',label:'Receipt feedback QR (replaces custom QR)',type:'bool'},
  {key:'reviewUrl',label:'Public review page (HTTPS)',type:'text'},
  { key: 'qrUrl', label: 'QR code URL', type: 'text' },
  { key: 'fontSize', label: 'Font size', type: 'select', options: ['small', 'normal', 'large'].map((v) => ({ value: v, label: v })) },
]

/** Company details (F029) and receipt customisation (F064). */
export function CompanySettings() {
  const [company, setCompany] = useState<Row | null>(null)
  useEffect(() => {
    void api.get<Row>('/v1/CompanyDetails').then(setCompany)
  }, [])
  if (!company) return <p className="muted">Loading…</p>
  return <CompanyForm company={company} onSaved={setCompany} />
}

function CompanyForm({ company, onSaved }: { company: Row; onSaved: (r: Row) => void }) {
  const form = useForm(COMPANY, company)
  const receipt = useForm(RECEIPT, company.receiptSettings ?? {})
  const [image,setImage]=useState<string|null>(company.displayImage??null)
  const [logo, setLogo] = useState<string | null>(company.receiptSettings?.logoUrl ?? null)
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const save = async () => {
    try {
      const rs: Row = { ...receipt.payload(), logoUrl: logo }
      for (const k of Object.keys(rs)) if (rs[k] === null) delete rs[k]
      const saved = await api.put<Row>('/v1/CompanyDetails', { ...form.payload(),displayImage:image, receiptSettings: rs })
      invalidate()
      onSaved(saved)
      setMsg({ ok: 'Saved' })
    } catch (e) {
      setMsg({ error: (e as Error).message })
    }
  }
  const onLogo = (file: File | undefined) => {
    if (!file) return
    if (file.size > 80 * 1024) {
      setMsg({ error: 'Logo must be under 80KB (256x256 recommended)' })
      return
    }
    const r = new FileReader()
    r.onload = () => setLogo(String(r.result))
    r.readAsDataURL(file)
  }
  return (
    <section>
      <div className="page-head">
        <h1>Company details & receipts</h1>
        <button className="primary" onClick={() => void save()}>
          Save
        </button>
      </div>
      <Notice {...msg} />
      <div className="grid2">
        <div className="card">
          <fieldset><legend>Customer display</legend>
            {image&&<><img src={image} alt="Idle screen" style={{maxWidth:200}}/><button type="button" onClick={()=>setImage(null)}>Remove</button></>}
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{
             const f=e.target.files?.[0]
             if(!f)return
             if(f.size>60000)return alert('Choose an image under 60 KB')
             const reader=new FileReader()
             reader.onload=()=>setImage(String(reader.result))
             reader.readAsDataURL(f)
            }}/>
          </fieldset>
          {['Company', 'Tax','Banking','Payments','Invoices','Loyalty'].map((g) => (
            <fieldset key={g}>
              <legend>{g}</legend>
              {COMPANY.filter((f) => f.group === g).map((f) => (
                <Field key={f.key} f={f} value={form.values[f.key]} onChange={(v) => form.set(f.key, v)} />
              ))}
            </fieldset>
          ))}
        </div>
        <div className="card">
          <fieldset>
            <legend>Receipt</legend>
            {RECEIPT.map((f) => (
              <Field key={f.key} f={f} value={receipt.values[f.key]} onChange={(v) => receipt.set(f.key, v)} />
            ))}
            <div className="field">
              <label htmlFor="logo">Logo (256x256, under 80KB)</label>
              <input id="logo" type="file" accept="image/png,image/jpeg,image/bmp" onChange={(e) => onLogo(e.target.files?.[0])} />
              {logo && (
                <div className="row">
                  <img src={logo} alt="Receipt logo" className="logo-preview" />
                  <button className="pill danger" onClick={() => setLogo(null)}>
                    Remove
                  </button>
                </div>
              )}
            </div>
          </fieldset>
        </div>
      </div>
    </section>
  )
}

const FLAG_LABELS: Record<string, string> = {
  canAccessTill: 'Access the till',
  canAccessBackOffice: 'Back Office access',
  isAdminOnTill: 'Admin on till',
  canRefundItems: 'Refund items',
  canAccessTablePlan: 'Access table plan',
  canApplyBasketDiscounts: 'Allow basket discount',
  canApplyItemDiscounts: 'Allow item discounts',
  canVoidItems: 'Allow all void lines',
  canDeleteUnorderedItems: 'Allow deletes',
  canClearTransaction: 'Clear transaction',
  canHoldTransaction: 'Hold transaction',
  canUseNoSale: 'No sale (open drawer)',
  canUsePettyCash: 'Petty cash',
  canAdjustFloat: 'Adjust float',
  canRunEndOfDay: 'Close till (End of Day)',
  canSeeEndOfDayReport: 'See End of Day figures (off = blind EOD)',
  canAdjustStock: 'Adjust stock',
  canStockTake: 'Stock take',
  canUnrestrictedStockTake: 'Unrestricted stock take',
  canManuallySelectCustomer: 'Select customer',
  canAccessCustomers: 'Access customers',
  canEditCustomerPoints: 'Edit customer points',
  canChangeTabSpendAmount: 'Change tab spend limit',
}

function PermissionsEditor({ row, reload }: { row: Row; reload: () => void }) {
  const [meta, setMeta] = useState<{ flags: string[]; limits: string[] } | null>(null)
  const [perms, setPerms] = useState<Row>(row.permissions ?? {})
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  useEffect(() => {
    void api.get<{ flags: string[]; limits: string[] }>('/v1/Permissions').then(setMeta)
  }, [])
  const save = async () => {
    try {
      await api.put('/v1/Role/' + row.id, { permissions: perms })
      setMsg({ ok: 'Permissions saved' })
      reload()
    } catch (e) {
      setMsg({ error: (e as Error).message })
    }
  }
  if (!meta) return null
  return (
    <fieldset>
      <legend>Permissions</legend>
      <Notice {...msg} />
      <div className="perm-grid">
        {meta.flags.map((f) => (
          <label key={f} className="check">
            <input type="checkbox" checked={perms[f] === true} onChange={(e) => setPerms({ ...perms, [f]: e.target.checked })} />
            {FLAG_LABELS[f] ?? f}
          </label>
        ))}
      </div>
      <h4>Limits (blank = no limit)</h4>
      {meta.limits.map((l) => (
        <div className="field" key={l}>
          <label htmlFor={'lim-' + l}>{l.replace(/([A-Z])/g, ' $1').replace(/^max/, 'Max')}{l.includes('Percentage') ? ' (%)' : ' (amount)'}</label>
          <input
            id={'lim-' + l}
            type="number"
            step={l.includes('Percentage') ? '1' : '0.01'}
            value={perms[l] === null || perms[l] === undefined ? '' : l.includes('Percentage') ? perms[l] : perms[l] / 100}
            onChange={(e) => setPerms({ ...perms, [l]: e.target.value === '' ? null : l.includes('Percentage') ? Number(e.target.value) : Math.round(Number(e.target.value) * 100) })}
          />
        </div>
      ))}
      <button className="primary" onClick={() => void save()}>
        Save permissions
      </button>
    </fieldset>
  )
}

export function RolesPage() {
  return (
    <ResourcePage
      spec={{
        title: 'Roles & permissions',
        singular: 'role',
        endpoint: '/v1/Role',
        description: 'Each staff member has one role. Permissions are enforced on the till and on the server.',
        columns: [
          { key: 'name', label: 'Name' },
          { key: 'description', label: 'Description' },
          { key: 'perms', label: 'Permissions on', text: (r) => String(Object.values(r.permissions ?? {}).filter((v) => v === true).length) },
        ],
        fields: [
          { key: 'name', label: 'Name', type: 'text', required: true },
          { key: 'description', label: 'Description', type: 'textarea' },
        ],
        defaults: { permissions: { canAccessTill: true } },
        extraEdit: (row, reload) => <PermissionsEditor row={row} reload={reload} />,
      }}
    />
  )
}
