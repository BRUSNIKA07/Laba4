<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { formatTime, useAccount } from './account';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { profile, isLoggenIn, login, register, logout } = useAccount();

const mode = ref<'login' | 'register'>('login');
const nickname = ref('');
const password = ref('');
const password2 = ref('');
const error = ref('');
const busy = ref(false);
const nick