<script setup lang="ts">
import {SHOW_ICP,ICP_TEXT,ICP_URL,SHOW_PSB,PSB_TEXT,PSB_URL,SHOW_FILING} from '../runtime'
import psbBadge from '../assets/psb-badge.png'
</script>
<template>
 <div v-if="SHOW_FILING" class="icp-footer" aria-label="网站备案信息">
  <a v-if="SHOW_ICP" class="icp-link" :href="ICP_URL" target="_blank" rel="noopener noreferrer" :title="ICP_TEXT">{{ICP_TEXT}}</a>
  <a v-if="SHOW_PSB" class="psb-link" :href="PSB_URL" target="_blank" rel="noopener noreferrer" :title="PSB_TEXT"><img :src="psbBadge" alt="" aria-hidden="true" width="14" height="14"/><span>{{PSB_TEXT}}</span></a>
 </div>
</template>
