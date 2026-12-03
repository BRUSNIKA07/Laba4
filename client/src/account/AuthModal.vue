<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { formatTime, useAccount } from '../account';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { profile, isLoggedIn, login, register, logout } = useAccount();

const mode = ref<'login' | 'register'>('login');
const nickname = ref('');
const password = ref('');
const password2 = ref('');
const error = ref('');
const busy = ref(false);
const nickInput = ref<HTMLInputElement | null>(null);

const NICKNAME_RE = /^[A-Za-z0-9_-]{3,24}$/;

watch(
  () => props.open,
  (open) => {
    if (!open) return;
    error.value = '';
    password.value = '';
    password2.value = '';
    void nextTick(() => nickInput.value?.focus());
  },
);

function setMode(next: 'login' | 'register'): void {
  mode.value = next;
  error.value = '';
}

async function submit(): Promise<void> {
  error.value = '';
  if (mode.value === 'register') {
    if (!NICKNAME_RE.test(nickname.value)) {
      error.value = 'Ник: 3–24 символа — латиница, цифры, _ и -';
      return;
    }
    if (password.value.length < 8) {
      error.value = 'Пароль: минимум 8 символов';
      return;
    }
    if (password.value !== password2.value) {
      error.value = 'Пароли не совпадают';
      return;
    }
  }
  busy.value = true;
  try {
    if (mode.value === 'register') await register(nickname.value, password.value);
    else await login(nickname.value, password.value);
    password.value = '';
    password2.value = '';
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Неизвестная ошибка';
  } finally {
    busy.value = false;
  }
}

function onLogout(): void {
  logout();
  emit('close');
}

// Окно не должно «просачивать» нажатия клавиш в игру (консольные команды, горячие клавиши)
function onKey(e: KeyboardEvent): void {
  e.stopPropagation();
  if (e.key === 'Escape') emit('close');
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="lo-overlay"
      @mousedown.self="emit('close')"
      @keydown="onKey"
      @keyup.stop
      @keypress.stop
    >
      <div class="lo-window" role="dialog" aria-modal="true" aria-label="Аккаунт">
        <header class="lo-head">
          <span>{{ isLoggedIn ? '> АККАУНТ' : '> ДОСТУП К ТЕРМИНАЛУ' }}</span>
          <button type="button" class="lo-close" aria-label="Закрыть" @click="emit('close')">[X]</button>
        </header>

        <!-- Игрок вошёл: профиль и статистика -->
        <section v-if="isLoggedIn && profile" class="lo-body">
          <p class="lo-hello">Оператор: <strong>{{ profile.nickname }}</strong></p>
          <dl class="lo-stats">
            <div><dt>Кампаний начато</dt><dd>{{ profile.stats.campaignsStarted }}</dd></div>
            <div><dt>Победы: «Связь и помощь»</dt><dd>{{ profile.stats.winsRadio }}</dd></div>
            <div><dt>Победы: «Автономность»</dt><dd>{{ profile.stats.winsAutonomy }}</dd></div>
            <div><dt>Поражения</dt><dd>{{ profile.stats.defeats }}</dd></div>
            <div><dt>Пережито ночей</dt><dd>{{ profile.stats.nightsSurvived }}</dd></div>
            <div><dt>Рекорд (ночь)</dt><dd>{{ profile.stats.bestNight }}</dd></div>
            <div><dt>Время в игре</dt><dd>{{ formatTime(profile.stats.playtimeSeconds) }}</dd></div>
          </dl>
          <button type="button" class="btn lo-wide" @click="onLogout">[ Выйти из аккаунта ]</button>
        </section>

        <!-- Игрок не вошёл: вход или регистрация -->
        <section v-else class="lo-body">
          <div class="lo-tabs" role="tablist">
            <button
              type="button"
              class="lo-tab"
              :class="{ 'is-active': mode === 'login' }"
              @click="setMode('login')"
            >Вход</button>
            <button
              type="button"
              class="lo-tab"
              :class="{ 'is-active': mode === 'register' }"
              @click="setMode('register')"
            >Регистрация</button>
          </div>

          <form class="lo-form" @submit.prevent="submit">
            <label class="lo-label">
              Ник
              <input
                ref="nickInput"
                v-model="nickname"
                class="lo-input"
                type="text"
                maxlength="24"
                spellcheck="false"
                autocomplete="username"
              />
            </label>
            <label class="lo-label">
              Пароль
              <input
                v-model="password"
                class="lo-input"
                type="password"
                :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
              />
            </label>
            <label v-if="mode === 'register'" class="lo-label">
              Повторите пароль
              <input v-model="password2" class="lo-input" type="password" autocomplete="new-password" />
            </label>

            <p v-if="mode === 'register'" class="lo-hint">
              Ник: 3–24 символа (латиница, цифры, _ и -). Пароль: от 8 символов.
            </p>
            <p v-if="error" class="lo-error" role="alert">! {{ error }}</p>

            <button type="submit" class="btn lo-wide" :disabled="busy">
              {{ busy ? '[ ... ]' : mode === 'login' ? '[ Войти ]' : '[ Создать аккаунт ]' }}
            </button>
          </form>
        </section>
      </div>
    </div>
  </Teleport>
</template>