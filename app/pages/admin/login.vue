<template>
  <UDashboardPanel :ui="{ root: 'min-h-0 flex-1', body: 'flex flex-1 items-center justify-center p-6 sm:p-6' }">
    <template #header>
      <UDashboardNavbar
        :toggle="false"
        :ui="{ root: 'px-6 sm:px-6' }"
      >
        <template #title>
          <AdminBreadcrumb :current="title" />
        </template>
      </UDashboardNavbar>
    </template>
    <template #body>
      <UAuthForm
        class="w-full max-w-sm"
        :schema="schema"
        :fields="fields"
        :providers="providers"
        :title="title"
        :description="$t('admin.auth.description')"
        :separator="providers.length ? $t('admin.auth.or') : undefined"
        :loading="pending"
        :submit="{ label: submitLabel }"
        icon="i-lucide-lock"
        @submit="onSubmit"
      >
        <template
          v-if="formNotice || formError"
          #validation
        >
          <UAlert
            v-if="formNotice"
            color="neutral"
            variant="subtle"
            icon="i-lucide-info"
            :title="formNotice"
          />
          <UAlert
            v-else
            color="error"
            variant="subtle"
            icon="i-lucide-circle-alert"
            :title="formError"
          />
        </template>
        <template #footer>
          <UButton
            color="neutral"
            variant="link"
            class="px-0"
            @click="toggleMode"
          >
            {{ mode === 'sign-in' ? $t('admin.auth.createAccount') : $t('admin.auth.haveAccount') }}
          </UButton>
        </template>
      </UAuthForm>
    </template>
  </UDashboardPanel>
</template>

<script setup lang="ts">
import type { AuthFormField, FormSubmitEvent } from '@nuxt/ui'
import { z } from 'zod'

definePageMeta({
  layout: 'admin',
  auth: { only: 'guest', redirectTo: '/admin' },
})
defineI18nRoute(false)

const { t, te } = useI18n()
const route = useRoute()
const pending = ref(false)
const formError = ref('')
const formNotice = ref('')

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(12),
  bootstrap: z.string().optional(),
})

type Schema = z.output<typeof schema>

const { data: providerFlags } = await useFetch('/api/admin-auth/providers')
const mode = ref<'sign-in' | 'sign-up'>(providerFlags.value?.hasAccount === false ? 'sign-up' : 'sign-in')
const signInEmail = useSignIn('email')
const signUpEmail = useSignUp('email')
const signInSocial = useSignIn('social')

const title = computed(() => mode.value === 'sign-in' ? t('admin.auth.signIn') : t('admin.auth.signUp'))
const submitLabel = computed(() => title.value)

const fields = computed<AuthFormField[]>(() => [
  {
    name: 'email',
    type: 'email',
    label: t('admin.auth.email'),
    required: true,
    autocomplete: 'username',
  },
  {
    name: 'password',
    type: 'password',
    label: t('admin.auth.password'),
    required: true,
    autocomplete: mode.value === 'sign-in' ? 'current-password' : 'new-password',
  },
  ...(mode.value === 'sign-up'
    ? [{
        name: 'bootstrap',
        type: 'password' as const,
        label: t('admin.auth.bootstrap'),
        required: true,
        autocomplete: 'off',
      }]
    : []),
])

const providers = computed(() => {
  if (!providerFlags.value?.github) {
    return []
  }
  return [{
    label: t('admin.auth.github'),
    icon: 'i-lucide-github',
    color: 'neutral' as const,
    variant: 'subtle' as const,
    onClick: () => {
      void signInSocial.execute({
        provider: 'github',
        callbackURL: safeRedirect(route.query.redirect),
      })
    },
  }]
})

function safeRedirect(value: unknown) {
  if (typeof value !== 'string') {
    return '/admin'
  }
  if (!value.startsWith('/admin') || value.startsWith('//') || value.includes('\\') || value.includes('://')) {
    return '/admin'
  }
  if (value.startsWith('/admin/login')) {
    return '/admin'
  }
  return value
}

function errorText(action: { error: { value: { code?: string, status?: number, error?: { code?: string } } | null } }) {
  const value = action.error.value
  const code = value?.code || value?.error?.code
  const status = value?.status
  if (code === 'FORBIDDEN' || code === 'INVALID_ORIGIN' || status === 403) {
    return t('admin.auth.notAllowed')
  }
  if (code) {
    const key = `auth.errors.${code}`
    if (te(key)) {
      return t(key)
    }
  }
  if (!value) {
    return t('admin.auth.unreachable')
  }
  return t('admin.auth.invalid')
}

function authCode(action: { error: { value: { code?: string, error?: { code?: string } } | null } }) {
  const value = action.error.value
  return value?.code || value?.error?.code
}

function accountAlreadyExists(code?: string) {
  return code === 'USER_ALREADY_EXISTS' || code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'
}

function toggleMode() {
  mode.value = mode.value === 'sign-in' ? 'sign-up' : 'sign-in'
  formError.value = ''
  formNotice.value = ''
}

async function onSubmit(event: FormSubmitEvent<Schema>) {
  pending.value = true
  formError.value = ''
  formNotice.value = ''
  const destination = safeRedirect(route.query.redirect)
  try {
    if (mode.value === 'sign-up') {
      if (!event.data.bootstrap?.trim()) {
        formError.value = t('admin.auth.notAllowed')
        return
      }
      await signUpEmail.execute({
        email: event.data.email,
        password: event.data.password,
        name: event.data.email.split('@')[0] || 'Admin',
        fetchOptions: {
          headers: {
            'x-admin-bootstrap': event.data.bootstrap ?? '',
          },
        },
      }, {
        onSuccess: () => {
          void navigateTo(destination)
        },
      })
      if (accountAlreadyExists(authCode(signUpEmail))) {
        mode.value = 'sign-in'
        await signInEmail.execute({
          email: event.data.email,
          password: event.data.password,
        }, {
          onSuccess: () => {
            void navigateTo(destination)
          },
        })
        if (!signInEmail.error.value) {
          return
        }
        formNotice.value = t('admin.auth.accountExists')
        return
      }
      if (signUpEmail.error.value) {
        formError.value = errorText(signUpEmail)
      }
      return
    }
    await signInEmail.execute({
      email: event.data.email,
      password: event.data.password,
    }, {
      onSuccess: () => {
        void navigateTo(destination)
      },
    })
    if (signInEmail.error.value) {
      formError.value = errorText(signInEmail)
    }
  }
  catch {
    formError.value = errorText(mode.value === 'sign-up' ? signUpEmail : signInEmail)
  }
  finally {
    pending.value = false
  }
}
</script>
