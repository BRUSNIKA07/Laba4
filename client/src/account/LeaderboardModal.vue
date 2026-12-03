<script setup lang="ts">
import { ref, watch } from 'vue';
import { formatTime, useAccount, type LeaderRow, type LeaderSort } from '../account';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { profile, fetchLeaderboard } = useAccount();

const SORTS: { key: LeaderSort; label: string }[] = [
  { key: 'bestNight', label: 'Рекорд ночей' },
  { key: 'wins', label: 'Победы' },
  { key: 'nights', label: 'Всего ночей' },
];

const sort = ref<LeaderSort>('bestNight');
const rows = ref<LeaderRow[]>([]);
const loading = ref(false);
const error = ref('');
let requestId = 0; // чтобы устаревший ответ не перезаписал свежий при быстром переключении

async function load(): Promise<void> {
  const id = ++requestId;
  loading.value = true;
  error.value = '';
  try {
    const data = await fetchLeaderboard(sort.value);
    if (id === requestId) rows.value = data;
  } catch (e) {
    if (id === requestId) {
      rows.value = [];
      error.value = e instanceof Error ? e.message : 'Не удалось загрузить рейтинг';
    }
  } finally {
    if (id === requestId) loading.value = false;
  }
}

watch(
  () => props.open,
  (open) => {
    if (open) void load(); // при каждом открытии — свежие данные
  },
);

function setSort(next: LeaderSort): void {
  sort.value = next;
  void load();
}

function isMe(row: LeaderRow): boolean {
  const me = profile.value;
  return me !== null && me.nickname.toLowerCase() === row.nickname.toLowerCase();
}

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
      tabindex="-1"
      @mousedown.self="emit('close')"
      @keydown="onKey"
      @keyup.stop
      @keypress.stop
    >
      <div class="lo-window lo-window--wide" role="dialog" aria-modal="true" aria-label="Рейтинг">
        <header class="lo-head">
          <span>> РЕЙТИНГ ОПЕРАТОРОВ</span>
          <button type="button" class="lo-close" aria-label="Закрыть" @click="emit('close')">[X]</button>
        </header>

        <section class="lo-body">
          <div class="lo-tabs" role="tablist">
            <button
              v-for="s in SORTS"
              :key="s.key"
              type="button"
              class="lo-tab"
              :class="{ 'is-active': sort === s.key }"
              @click="setSort(s.key)"
            >{{ s.label }}</button>
          </div>

          <p v-if="loading" class="lo-hint">> ЗАГРУЗКА ДАННЫХ…</p>
          <p v-else-if="error" class="lo-error" role="alert">! {{ error }}</p>
          <p v-else-if="rows.length === 0" class="lo-hint">> ПОКА ПУСТО: НИКТО НЕ ЗАВЕРШИЛ КАМПАНИЮ</p>

          <div v-else class="lo-table-wrap">
            <table class="lo-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Игрок</th>
                  <th>Победы</th>
                  <th>Поражения</th>
                  <th>Рекорд</th>
                  <th>Ночей</th>
                  <th>Время</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, i) in rows" :key="row.nickname" :class="{ 'is-me': isMe(row) }">
                  <td>{{ i + 1 }}</td>
                  <td>{{ row.nickname }}</td>
                  <td>{{ row.wins }}</td>
                  <td>{{ row.defeats }}</td>
                  <td>{{ row.bestNight }}</td>
                  <td>{{ row.nightsSurvived }}</td>
                  <td>{{ formatTime(row.playtimeSeconds) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  </Teleport>
</template>