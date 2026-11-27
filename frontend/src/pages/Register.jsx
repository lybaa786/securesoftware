
import { useState } from 'react'
import './Register.css'

function Register() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()

    setMessage('')
    setError('')
    setLoading(true)

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name,
          email,
          password
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || 'Registration failed'
        )
      }

      setMessage('Registration successful!')

      setName('')
      setEmail('')
      setPassword('')

    } catch (err) {
      setError(
        err.message || 'Unable to register'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="register-page">
      <div className="register-card">

        <h1>Create Student Account</h1>

        <p>
          Join StudentMarket to buy and
          sell student essentials.
        </p>

        <form onSubmit={handleSubmit}>

          <label htmlFor="register-name">
            Full Name
          </label>

          <input
            id="register-name"
            type="text"
            placeholder="Enter your full name"
            value={name}
            onChange={e => setName(e.target.value)}
            minLength={2}
            maxLength={100}
            autoComplete="name"
            required
          />

          <label htmlFor="register-email">
            Email Address
          </label>

          <input
            id="register-email"
            type="email"
            placeholder="student@example.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            maxLength={255}
            autoComplete="email"
            required
          />

          <label htmlFor="register-password">
            Password
          </label>

          <input
            id="register-password"
            type="password"
            placeholder="At least 12 characters"
            value={password}
            onChange={e => setPassword(e.target.value)}
            minLength={12}
            maxLength={128}
            autoComplete="new-password"
            required
          />

          <button
            type="submit"
            disabled={loading}
          >
            {loading
              ? 'Creating Account...'
              : 'Create Account'}
          </button>

        </form>

        {message && (
          <p
            className="register-success"
            role="status"
          >
            {message}
          </p>
        )}

        {error && (
          <p
            className="register-error"
            role="alert"
          >
            {error}
          </p>
        )}

      </div>
    </main>
  )
}

export default Register
