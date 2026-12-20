import {Sites,Summary,Billing,DataTools} from './pages/Enterprise'
import {PaymentLinks,Outbox} from './pages/PaymentLinks'
import {Accounting,Developer,Bulk,Authenticator} from './pages/Apps'
import {WebOrders} from './pages/Stores'
import { useEffect, useState, type ReactNode } from 'react'
import './App.css'
import { api, getSession, setDefaultCurrency, setSession, type Row, type Session } from './lib/api'
import { invalidate } from './lib/lookups'
import { ResourcePage } from './components/ResourcePage'
import { resources } from './pages/resources'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { CompanySettings, RolesPage } from './pages/Settings'
import {Documents,StockReports} from './pages/StockDocuments'
import { StockLevels, StockTakes } from './pages/Stock'
import { Reports, Transactions } from './pages/Reports'
import { TablePlan } from './pages/TablePlan'
import { Hardware } from './pages/Hardware'
import { AgeReport } from './pages/AgeReport'
import { Availability } from './pages/Availability'
import { InvoicesPage } from './pages/Invoices'
import { PaymentsSetup, Security, QrApprove } from './pages/Security'

interface NavItem {
  path: string
  label: string
  render: (currency: string) => ReactNode
}
interface NavGroup {
  label: string
  icon: string
  items: NavItem[]
}

const res = (key: string): ((c: string) => ReactNode) => () => <ResourcePage key={key} spec={resources[key]} />

const NAV: NavGroup[] = [
  { label: 'Home', icon: '⌂', items: [{ path: 'dashboard', label: 'Dashboard', render: (c) => <Dashboard currency={c} /> }] },
  {
    label: 'Products',
    icon: '▦',
    items: [
      { path: 'products', label: 'Products', render: res('products') },
      { path:'promotions', label:'Promotions', render:res('promotions') },
      { path:'bands', label:'Price bands', render:res('bands') },
      { path: 'categories', label: 'Categories', render: res('categories') },
      { path: 'modifiers', label: 'Modifiers', render: res('modifiers') },
      { path: 'suppliers', label: 'Suppliers', render: res('suppliers') },
      { path: 'brands', label: 'Brands', render: res('brands') },
    ],
  },
  {
    label: 'Stock',
    icon: '▤',
    items: [
      { path: 'stock', label: 'Stock levels', render: (c) => <StockLevels currency={c} /> },
      {path:'transfers',label:'Transfers',render:()=> <Documents key="transfers"/>},
      {path:'purchase',label:'Purchase orders',render:()=> <Documents key="purchase" purchase/>},
      {path:'stock-reports',label:'Stock reports',render:()=> <StockReports/>},
      { path: 'stock-takes', label: 'Stock takes', render: (c) => <StockTakes currency={c} /> },
    ],
  },
  {
    label: 'Reports',
    icon: '▥',
    items: [
      { path: 'reports', label: 'Reports', render: (c) => <Reports key="reports" currency={c} /> },
      { path: 'transactions', label: 'Transactions', render: (c) => <Transactions currency={c} /> },
      { path:'age', label:'Age verification', render:()=> <AgeReport/> },
      { path: 'banking', label: 'Banking', render: (c) => <Reports key="banking" currency={c} initial="tenders" /> },
    ],
  },
  {
    label: 'Customers',
    icon: '☺',
    items: [
      { path: 'customers', label: 'Customers', render: res('customers') },
      { path: 'customer-types', label: 'Customer types', render: res('customerTypes') },
      { path: 'invoices', label: 'Invoices', render: (c) => <InvoicesPage currency={c} /> },
    ],
  },
  {
    label: 'Staff',
    icon: '♟',
    items: [
      { path: 'staff', label: 'Staff', render: res('staff') },
      {path:'clocking-types',label:'Clocking types',render:res('clockTypes')},
      {path:'payroll',label:'Payroll',render:res('payroll')},
      {path:'multi-site',label:'Multi-site manager',render:()=> <Sites/>},
      {path:'data-tools',label:'Downloads and restore',render:()=> <DataTools/>},
      {path:'billing',label:'Subscriptions and billing',render:()=> <Billing/>},
      {path:'sub-logins',label:'Sub-logins',render:res('logins')},
      { path: 'roles', label: 'Roles & permissions', render: () => <RolesPage /> },
    ],
  },
  {
    label:'Online',icon:'◉',items:[
      {path:'storefront',label:'Online store',render:res('stores')},
      {path:'web-orders',label:'Orders and bookings',render:()=> <WebOrders/>}
    ]
  },
  {
    label: 'Hospitality',
    icon: '◫',
    items: [
      { path: 'table-plan', label: 'Table plan', render: () => <TablePlan /> },
      { path: 'order-channels', label: 'Order channels', render: res('orderChannels') },
      { path: 'courses', label: 'Courses', render: res('courses') },
      { path: 'note-presets', label: 'Note presets', render: res('notePresets') },
      { path: 'service-stages', label: 'Service stages', render: res('serviceStages') },
      { path: 'availability', label: 'Availability (86)', render: () => <Availability /> },
    ],
  },
  {
    label:'Apps',icon:'+',items:[
      {path:'payment-links',label:'Payment links (test)',render:()=> <PaymentLinks/>},
      {path:'accounting',label:'Accounting',render:()=> <Accounting/>},
      {path:'outbox',label:'Local outbox',render:()=> <Outbox/>},
      {path:'apps',label:'App store',render:res('apps')},
      {path:'import',label:'Bulk import',render:()=> <Bulk/>},
      {path:'widgets',label:'Dashboard widgets',render:res('widgets')},
      {path:'hooks',label:'Webhooks',render:res('hooks')},
      {path:'api',label:'Developer access',render:()=> <Developer/>},
      {path:'authenticator',label:'Authenticator',render:()=> <Authenticator/>},
      {path:'security',label:'Passkeys and sign-in',render:()=> <Security/>}
    ]
  },
  {
    label: 'Setup',
    icon: '⚙',
    items: [
      { path: 'company', label: 'Company & receipts', render: () => <CompanySettings /> },
      { path: 'locations', label: 'Locations', render: res('locations') },
      { path: 'devices', label: 'Devices', render: res('devices') },
      { path: 'printers', label: 'Printers', render: res('printers') },
      { path: 'hardware', label: 'Hardware', render: () => <Hardware /> },
      { path: 'tax-rates', label: 'Tax rates', render: res('taxRates') },
      { path: 'tax-groups', label: 'Tax groups', render: res('taxGroups') },
      { path: 'tenders', label: 'Tender types', render: res('tenders') },
      { path: 'payments', label: 'Payments setup', render: () => <PaymentsSetup /> },
      { path: 'refund-reasons', label: 'Refund reasons', render: res('refundReasons') },
      { path: 'discount-reasons', label: 'Discount reasons', render: res('discountReasons') },
      { path: 'cash-reasons', label: 'Cash reasons', render: res('cashReasons') },
    ],
  },
]

const ALL = NAV.flatMap((g) => g.items)
const currentPath = () => window.location.hash.replace(/^#\/?/, '') || 'dashboard'

function useSession(): Session | null {
  const [s, setS] = useState(getSession)
  useEffect(() => {
    const on = () => setS(getSession())
    window.addEventListener('bo-session', on)
    window.addEventListener('storage', on)
    return () => {
      window.removeEventListener('bo-session', on)
      window.removeEventListener('storage', on)
    }
  }, [])
  return s
}

export default function App() {
  const session = useSession()
  const [path, setPath] = useState(currentPath)
  const [loaded, setLoaded] = useState<{ businessId: string; company: Row } | null>(null)
  const [navOpen, setNavOpen] = useState(false)

  useEffect(() => {
    const on = () => {
      setPath(currentPath())
      setNavOpen(false)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const businessId = session?.business.id
  useEffect(() => {
    if (!businessId) return
    api
      .get<Row>('/v1/CompanyDetails')
      .then((c) => {
        setDefaultCurrency(c.currency)
        setLoaded({ businessId, company: c })
      })
      .catch(() => setLoaded({ businessId, company: { name: '', currency: 'GBP' } }))
  }, [businessId])

  const qrApprove = path.startsWith('qr-approve/') ? path.slice('qr-approve/'.length) : null
  if (!session) return <Login qrApprove={qrApprove} />
  if (qrApprove) return <QrApprove id={qrApprove} />
  if(session.user.siteId)return <Summary limited/>
  const company = loaded?.businessId === session.business.id ? loaded.company : null
  if (!company) return <p className="muted center">Loading…</p>

  const item = ALL.find((i) => i.path === path) ?? ALL[0]
  const group = NAV.find((g) => g.items.includes(item))
  return (
    <div className="shell">
      <aside className={'sidebar' + (navOpen ? ' open' : '')}>
        <div className="brand">
          <span className="logo-mark small" aria-hidden>
            BO
          </span>
          <span>Back Office</span>
        </div>
        <nav>
          {NAV.map((g) => (
            <div key={g.label} className={'nav-group' + (g === group ? ' current' : '')}>
              <a href={'#/' + g.items[0].path} className="nav-head">
                <span className="nav-icon" aria-hidden>
                  {g.icon}
                </span>
                {g.label}
              </a>
              {g === group &&
                g.items.length > 1 &&
                g.items.map((i) => (
                  <a key={i.path} href={'#/' + i.path} className={'nav-item' + (i === item ? ' active' : '')}>
                    {i.label}
                  </a>
                ))}
            </div>
          ))}
        </nav>
      </aside>
      <div className="main">
        <header className="topbar">
          <button className="icon menu-toggle" aria-label="Menu" onClick={() => setNavOpen(!navOpen)}>
            ☰
          </button>
          <span className="crumbs">
            {group?.label} {group && group.items.length > 1 && <>› {item.label}</>}
          </span>
          <span className="spacer" />
          <span className="muted">{company.name || session.business.name}</span>
          <span className="muted">{session.user.email}</span>
          <button className="secondary" onClick={() => {
              invalidate()
              setSession(null)
            }}
          >
            Sign out
          </button>
        </header>
        <main className="content">{item.render(company.currency ?? 'GBP')}</main>
      </div>
    </div>
  )
}
