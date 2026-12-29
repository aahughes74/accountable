import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { signIn } from '../lib/auth'
import Field from './Field'
import Logo from './Logo'
import { button, input, panel } from './ui/styles'

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email'),
  password: z.string().min(1, 'Enter your password'),
})

export default function SignIn() {
  const [failure, setFailure] = useState<string>()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })

  const submit = handleSubmit(async ({ email, password }) => {
    setFailure(undefined)
    setFailure(await signIn(email, password))
  })

  return (
    <main className="grid min-h-screen place-items-center p-6">
      <form onSubmit={submit} noValidate className={`${panel} grid w-[360px] gap-4`}>
        <div className="flex items-center gap-3">
          <Logo />
          <h1 className="text-[22px] font-semibold tracking-tight">Accountable</h1>
        </div>
        <Field id="email" label="Email" error={errors.email?.message}>
          <input
            id="email"
            type="email"
            autoComplete="username"
            className={input}
            {...register('email')}
          />
        </Field>
        <Field id="password" label="Password" error={errors.password?.message}>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            className={input}
            {...register('password')}
          />
        </Field>
        {failure && (
          <p role="alert" className="font-medium text-raspberry-text">
            {failure}
          </p>
        )}
        <button type="submit" className={button.main} disabled={isSubmitting}>
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}
