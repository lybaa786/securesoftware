import { useCallback, useEffect, useState } from 'react'
import './Wallet.css'

// ============================================
// CSRF TOKEN (same pattern as Settings.jsx)
// ============================================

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

// ============================================
// DISPLAY HELPERS
// ============================================

const QUICK_AMOUNTS = ['5', '10', '20', '50']

// Same rule as the server: up to 2 decimal places.
// The server re-checks everything; this is only for
// friendlier error messages.
const AMOUNT_PATTERN = /^\d{1,3}(\.\d{1,2})?$/

const transactionLabels = {
  top_up: 'Top-up',
  purchase: 'Purchase',
  sale: 'Sale'
}

function formatMoney(value) {
  const number = Number(value)
  return `£${Number.isFinite(number) ? number.toFixed(2) : '0.00'}`
}

function formatDate(value) {
  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString('en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short'
      })
}

// Text only: React escapes these strings, so a
// listing title such as <script> is shown as text.
function describeTransaction(transaction) {
  if (transaction.type === 'top_up') {
    return 'Demo wallet top-up'
  }

  const title = transaction.product_title || 'Removed listing'
  const person = transaction.counterparty_name || 'a student'

  return transaction.type === 'purchase'
    ? `${title} (from ${person})`
    : `${title} (bought by ${person})`
}

// ============================================
// WALLET PAGE
// ============================================

function Wallet({ onBack }) {
  const [balance, setBalance] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [amount, setAmount] = useState('')
  const [toppingUp, setToppingUp] = useState(false)
  const [topUpError, setTopUpError] = useState('')
  const [topUpSuccess, setTopUpSuccess] = useState('')

  const loadWallet = useCallback(async () => {
    try {
      const response = await fetch('/api/wallet', {
        credentials: 'same-origin',
        cache: 'no-store'
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to load wallet.')
      }

      setBalance(data.balance)
      setTransactions(
        Array.isArray(data.transactions) ? data.transactions : []
      )
    } catch (error) {
      setLoadError(error.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadWallet()
  }, [loadWallet])

  async function handleTopUp(event) {
    event.preventDefault()
    setTopUpError('')
    setTopUpSuccess('')

    const trimmed = amount.trim()

    if (!AMOUNT_PATTERN.test(trimmed)) {
      setTopUpError('Enter an amount like 10 or 12.50.')
      return
    }

    const value = Number(trimmed)

    if (value < 1 || value > 200) {
      setTopUpError('Top-ups must be between £1.00 and £200.00.')
      return
    }

    setToppingUp(true)

    try {
      const csrfToken = await getCsrfToken()
      const response = await fetch('/api/wallet/top-up', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken
        },
        body: JSON.stringify({ amount: trimmed })
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to top up wallet.')
      }

      setAmount('')
      setTopUpSuccess(data.message)
      await loadWallet()
    } catch (error) {
      setTopUpError(error.message)
    } finally {
      setToppingUp(false)
    }
  }

  return (
    <main className="wallet-page">
      <section className="wallet-panel">
        <button
          type="button"
          className="wallet-back-button"
          onClick={onBack}
        >
          ← Back to Marketplace
        </button>

        <h1>My Wallet</h1>
        <p className="wallet-intro">
          Use your wallet balance to buy items from other students.
        </p>

        <p className="wallet-demo-notice" role="note">
          Demo wallet for coursework: no real money is used and no card
          details are ever requested. Never enter real payment details on
          this site.
        </p>

        {loading && <p>Loading your wallet...</p>}

        {loadError && (
          <p className="wallet-error" role="alert">
            {loadError}
          </p>
        )}

        {!loading && !loadError && (
          <>
            <section className="wallet-balance-card" aria-live="polite">
              <span>Available balance</span>
              <strong>{formatMoney(balance)}</strong>
            </section>

            <section className="wallet-section">
              <h2>Top up</h2>
              <p>Add between £1 and £200 at a time (maximum balance £1,000).</p>

              <div className="wallet-quick-amounts">
                {QUICK_AMOUNTS.map(quick => (
                  <button
                    key={quick}
                    type="button"
                    className={amount === quick ? 'selected' : ''}
                    onClick={() => setAmount(quick)}
                  >
                    £{quick}
                  </button>
                ))}
              </div>

              <form onSubmit={handleTopUp}>
                <label htmlFor="wallet-amount">Amount (£)</label>
                <input
                  id="wallet-amount"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="e.g. 15.00"
                  maxLength={6}
                  required
                  value={amount}
                  onChange={event => setAmount(event.target.value)}
                />

                <button type="submit" disabled={toppingUp}>
                  {toppingUp ? 'Adding funds...' : 'Add funds'}
                </button>
              </form>

              {topUpError && (
                <p className="wallet-error" role="alert">
                  {topUpError}
                </p>
              )}
              {topUpSuccess && (
                <p className="wallet-success" role="status">
                  {topUpSuccess}
                </p>
              )}
            </section>

            <section className="wallet-section">
              <h2>Transaction history</h2>

              {transactions.length === 0 ? (
                <p>No transactions yet.</p>
              ) : (
                <div className="wallet-table-wrapper">
                  <table className="wallet-table">
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col">Type</th>
                        <th scope="col">Details</th>
                        <th scope="col">Amount</th>
                        <th scope="col">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.map(transaction => {
                        const isCredit = transaction.type !== 'purchase'

                        return (
                          <tr key={transaction.id}>
                            <td>{formatDate(transaction.created_at)}</td>
                            <td>
                              <span className={`wallet-type wallet-type-${transaction.type}`}>
                                {transactionLabels[transaction.type] || 'Other'}
                              </span>
                            </td>
                            <td>{describeTransaction(transaction)}</td>
                            <td className={isCredit ? 'wallet-credit' : 'wallet-debit'}>
                              {isCredit ? '+' : '−'}
                              {formatMoney(transaction.amount)}
                            </td>
                            <td>{formatMoney(transaction.balance_after)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </section>
    </main>
  )
}

export default Wallet