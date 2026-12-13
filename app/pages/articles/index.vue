<template>
  <div>
    <SiteDraftBody
      v-if="blog"
      :value="blog"
    />

    <Posts
      v-if="posts"
      :posts="posts"
    />
  </div>
</template>

<script setup lang="ts">
defineOgImage('Page')

const { content: blog, isTranslated } = await useTranslatedContent('blog', queryCollection('pages').where('stem', 'LIKE', `%blog`))
const posts = await useTranslatedContent('articles', queryCollection('articles').order('created', 'DESC'), articles => articles.content)

const store = layoutStore()
store.notTranslated = !isTranslated

const { t } = useI18n()
useHead(() => ({
  title: t('header.articles'),
}))

defineContentOgImageFrom(blog)
</script>
