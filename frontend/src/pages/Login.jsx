
import { useState } from 'react'
import './Register.css'

function Login({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()

    setError('')
    setLoading(true)

    try {
      // Get the CSRF token from the backend
      const csrfResponse = await fetch('/api/auth/csrf', {
        credentials: 'same-origin'
      })

      if (!csrfResponse.ok) {
        throw new Error('Unable to start login')
      }

      const { csrfToken } = await csrfResponse.json()

      // Send login details to the Express backend
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken
        },
        body: JSON.stringify({
          email,
          password
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || 'Login failed'
        )
      }

      // Clear the password after successful login
      setPassword('')

      // Inform App.jsx that login succeeded
      onLogin(data.user)

    } catch (err) {
      setError(
        err.message || 'Unable to login'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="register-page">
      <div className="register-card">

        <h1>Student Login</h1>

        <p>
          Sign in to your StudentMarket account.
        </p>

        <form onSubmit={handleSubmit}>

          <label htmlFor="login-email">
            Email Address
          </label>

          <input
            id="login-email"
            type="email"
            placeholder="student@example.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            autoComplete="username"
            maxLength={255}
            required
          />

          <label htmlFor="login-password">
            Password
          </label>

          <input
            id="login-password"
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />

          <button
            type="submit"
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Login'}
          </button>

        </form>

        {error && (
          <p className="register-error" role="alert">
            {error}
          </p>
        )}

      </div>
    </main>
  )
}

export default Login
