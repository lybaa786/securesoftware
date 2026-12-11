import { useState } from 'react'
import './Settings.css'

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

function Settings({ onBack, onAccountDeleted }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changeError, setChangeError] = useState('')
  const [changeSuccess, setChangeSuccess] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)

  const [deletePassword, setDeletePassword] = useState('')
  const [deleteConfirmation, setDeleteConfirmation] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [deletingAccount, setDeletingAccount] = useState(false)

  async function handlePasswordChange(event) {
    event.preventDefault()
    setChangeError('')
    setChangeSuccess('')

    if (newPassword !== confirmPassword) {
      setChangeError('The new passwords do not match.')
      return
    }

    if (newPassword === currentPassword) {
      setChangeError('Choose a password different from your current one.')
      return
    }

    setChangingPassword(true)

    try {
      const csrfToken = await getCsrfToken()
      const response = await fetch('/api/auth/change-password', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken
        },
        body: JSON.stringify({
          currentPassword,
          newPassword
        })
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to change password.')
      }

      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setChangeSuccess(data.message)
    } catch (error) {
      setChangeError(error.message)
    } finally {
      setChangingPassword(false)
    }
  }

  async function handleAccountDeletion(event) {
    event.preventDefault()
    setDeleteError('')

    if (deleteConfirmation !== 'DELETE') {
      setDeleteError('Type DELETE to confirm account deletion.')
      return
    }

    setDeletingAccount(true)

    try {
      const csrfToken = await getCsrfToken()
      const response = await fetch('/api/auth/delete-account', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken
        },
        body: JSON.stringify({
          currentPassword: deletePassword,
          confirmation: deleteConfirmation
        })
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to delete account.')
      }

      onAccountDeleted(data.message)
    } catch (error) {
      setDeleteError(error.message)
    } finally {
      setDeletingAccount(false)
    }
  }

  return (
    <main className="settings-page">
      <section className="settings-panel">
        <button
          type="button"
          className="settings-back-button"
          onClick={onBack}
        >
          ← Back to Marketplace
        </button>

        <h1>Settings</h1>
        <p className="settings-intro">
          Manage your account security and account data.
        </p>

        <section className="settings-section">
          <h2>Change password</h2>
          <p>Use a new password with at least 12 characters.</p>

          <form onSubmit={handlePasswordChange}>
            <label htmlFor="settings-current-password">
              Current password
            </label>
            <input
              id="settings-current-password"
              type="password"
              autoComplete="current-password"
              maxLength={128}
              required
              value={currentPassword}
              onChange={event => setCurrentPassword(event.target.value)}
            />

            <label htmlFor="settings-new-password">
              New password
            </label>
            <input
              id="settings-new-password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
              value={newPassword}
              onChange={event => setNewPassword(event.target.value)}
            />

            <label htmlFor="settings-confirm-password">
              Confirm new password
            </label>
            <input
              id="settings-confirm-password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
              value={confirmPassword}
              onChange={event => setConfirmPassword(event.target.value)}
            />

            <button type="submit" disabled={changingPassword}>
              {changingPassword ? 'Changing password...' : 'Change password'}
            </button>
          </form>

          {changeError && (
            <p className="settings-error" role="alert">
              {changeError}
            </p>
          )}
          {changeSuccess && (
            <p className="settings-success" role="status">
              {changeSuccess}
            </p>
          )}
        </section>

        <section className="settings-section settings-danger-zone">
          <h2>Delete account</h2>
          <p>
            This permanently removes your account and listings. Your
            conversation history will remain, with your name shown as
            &quot;Deleted user&quot;.
          </p>

          <form onSubmit={handleAccountDeletion}>
            <label htmlFor="settings-delete-password">
              Current password
            </label>
            <input
              id="settings-delete-password"
              type="password"
              autoComplete="current-password"
              maxLength={128}
              required
              value={deletePassword}
              onChange={event => setDeletePassword(event.target.value)}
            />

            <label htmlFor="settings-delete-confirmation">
              Type DELETE to confirm
            </label>
            <input
              id="settings-delete-confirmation"
              type="text"
              autoComplete="off"
              required
              value={deleteConfirmation}
              onChange={event => setDeleteConfirmation(event.target.value)}
            />

            <button
              className="settings-delete-button"
              type="submit"
              disabled={deletingAccount}
            >
              {deletingAccount ? 'Deleting account...' : 'Delete account'}
            </button>
          </form>

          {deleteError && (
            <p className="settings-error" role="alert">
              {deleteError}
            </p>
          )}
        </section>
      </section>
    </main>
  )
}

export default Settings
