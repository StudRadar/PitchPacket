import React from 'react'
import { createRoot } from 'react-dom/client'
import './sections/pricing/style.css'
import Pricing from './sections/pricing/App.jsx'

export default function PricingSection() {
  return <div className="pricing-root"><Pricing /></div>
}
createRoot(document.getElementById('pricing')).render(<PricingSection />)
