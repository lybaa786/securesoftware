import { useState } from 'react'
import './BuyWithWallet.css'

// ============================================
// BUY WITH WALLET BUTTON (product cards)
// ============================================

// Two-step: "Buy with Wallet" -> "Confirm £X".
// The confirm step stops accidental one-click buys.
//
// The price shown on the card is sent as
// expectedPrice. The server charges the price in
// the database and refuses if they differ, so a
// changed price is never silently charged.

async function getCsrfToken() {
  const response = await fetch('/api/auth/csrf', {
    credentials: 'same-origin'
  })

  if (!response.ok) {
    throw new Error('Unable to verify this request.')
  }

  const data = await response.json()

  if (!data.csrfToken) {
    throw new Error('Unable to verify this request.')
  }

  return data.csrfToken
}

function BuyWithWallet({ product, onPurchased, onOpenWallet }) {
  const [confirming, setConfirming] = useState(false)
  const [buying, setBuying] = useState(false)
  const [error, setError] = useState('')
  const [insufficient, setInsufficient] = useState(false)

  const price = Number(product.price)
  const priceText = Number.isFinite(price) ? price.toFixed(2) : '0.00'

  async function handleConfirm() {
    if (buying) {
      return
    }

    setBuying(true)
    setError('')
    setInsufficient(false)

    try {
      const csrfToken = await getCsrfToken()
      const response = await fetch(
        `/api/wallet/purchase/${encodeURIComponent(product.id)}`,
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken
          },
          body: JSON.stringify({ expectedPrice: priceText })
        }
      )
      const data = await response.json()

      if (!response.ok) {
        if (data.error === 'Insufficient wallet balance') {
          setInsufficient(true)
        }
        throw new Error(data.error || 'Unable to complete purchase.')
      }

      onPurchased(product.id, data.message)
    } catch (purchaseError) {
      setError(purchaseError.message)
      setConfirming(false)
    } finally {
      setBuying(false)
    }
  }

  return (
    <div className="buy-with-wallet">
      {!confirming ? (
        <button
          type="button"
          className="btn-buy"
          onClick={() => {
            setError('')
            setInsufficient(false)
            setConfirming(true)
          }}
        >
          Buy with Wallet
        </button>
      ) : (
        <div className="buy-confirm" role="group" aria-label="Confirm purchase">
          <p>Pay £{priceText} from your wallet?</p>
          <div className="buy-confirm-actions">
            <button
              type="button"
              className="btn-buy"
              onClick={handleConfirm}
              disabled={buying}
            >
              {buying ? 'Paying...' : `Confirm £${priceText}`}
            </button>
            <button
              type="button"
              className="btn-muted"
              onClick={() => setConfirming(false)}
              disabled={buying}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="buy-error" role="alert">
          {error}
          {insufficient && (
            <>
              {' '}
              <button
                type="button"
                className="buy-link"
                onClick={onOpenWallet}
              >
                Top up wallet
              </button>
            </>
          )}
        </p>
      )}
    </div>
  )
}

export default BuyWithWallet