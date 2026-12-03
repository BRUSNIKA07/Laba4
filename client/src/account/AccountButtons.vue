<script setup lang="ts">
import { onMounted, ref } from 'vue';
import '../../styles/account.css';
import { useAccount } from '../account';
import AuthModal from './AuthModal.vue';
import LeaderboardModal from './LeaderboardModal.vue';

const { profile, isLoggenIn, init } = useAccount();
const authOpen = ref(false);
const boardOpen = ref(false)

onMounted(() => {
    void init();
});
</script>

<template>
    <div class="io-account">
        <button type="button" class="btn" @click="authOpen = true">
            {{  isLoggenIn && profile ? `[ ${profile.nickname} ]` : '[Войти / регистрация]' }}
        </button> 

        <button type="button" class="btn" @click="boardOpen = true">[ Рейтинг ]</button>

        <AuthModal :open="authOpen" @close="authOpen = false" />
        <LeaderboardModal :open="boardOpen" @close="boardOpen = false" />
    </div>
</template>