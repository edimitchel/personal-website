<template>
  <div class="about-container mx-auto min-w-0 max-w-full px-4 py-2">
    <section>
      <div class="flex flex-col @lg:flex-row items-center gap-8">
        <div class="profile-info flex-1 text-center">
          <slot name="identity">
            <h2 class="text-2xl @lg:text-3xl underline decoration-tone-600 mb-4 mt-0">
              {{ title }}
            </h2>
            <p class="text-lg leading-relaxed text-balance">
              {{ description }}
            </p>
          </slot>
        </div>
      </div>
    </section>

    <ContactForm />

    <section class="skills-section my-15">
      <h2 class="text-2xl font-bold my-4 text-center text-ink">
        {{ skillsTitle || text('skills_n_expertise') }}
      </h2>
      <div class="grid min-w-0 grid-cols-1 @md:grid-cols-2 @lg:grid-cols-2 gap-6">
        <template v-if="$slots.skills">
          <slot name="skills" />
        </template>
        <SpotlightCard
          v-for="(skillCategory, index) in skills"
          v-else
          :key="skillCategory.category"
          spotlight-color="#f4f4f4"
          class="skill-category min-w-0 bg-paper rounded-lg p-6 shadow-sm shadow-tone/40 transition-shadow"
          :class="{ '@md:col-span-2': index % 2 === 0 && index === skills.length - 1 }"
        >
          <h4 class="text-xl font-semibold m-0 mb-4 text-ink flex min-w-0 items-center">
            <span class="text-2xl mr-2 shrink-0">
              <UIcon
                v-if="skillCategory.iconName"
                :name="skillCategory.iconName"
              />
              <template v-else>{{ skillCategory.icon }}</template>
            </span>
            <span class="min-w-0">{{ skillCategory.category }}</span>
          </h4>
          <div class="flex min-w-0 max-w-full flex-wrap gap-2">
            <span
              v-for="skill in skillCategory.items"
              :key="skill"
              class="max-w-full break-words px-3 py-1 bg-tone-200 text-tone-800 rounded-full text-sm font-medium"
            >
              {{ skill }}
            </span>
          </div>
        </SpotlightCard>
      </div>
    </section>

    <section class="tech-stack-section mb-12">
      <h2 class="text-2xl font-bold my-8 text-center text-ink">
        {{ stackTitle || text('tech_stack') }}
      </h2>
      <div class="grid min-w-0 grid-cols-1 gap-4">
        <slot name="stack">
          <div
            v-for="stackCategory in techStack"
            :key="stackCategory.category"
            class="stack-category min-w-0"
          >
            <h3 class="text-xl font-semibold m-0 mb-4 text-ink">
              {{ stackCategory.category }}
            </h3>
            <div class="grid min-w-0 grid-cols-2 gap-4 @sm:grid-cols-3">
              <div
                v-for="tech in stackCategory.technologies"
                :key="tech.name"
                class="tech-item min-w-0 bg-paper rounded-lg p-4 text-center shadow-sm shadow-tone/40 transition-shadow"
              >
                <div class="text-3xl mb-2">
                  <Icon
                    :name="tech.iconName"
                    mode="css"
                    class="tech-logo inline-block"
                  />
                </div>
                <div class="break-words text-sm font-medium text-ink">
                  {{ tech.name }}
                </div>
                <div class="break-words text-xs text-tone-600">
                  {{ tech.level }}
                </div>
              </div>
            </div>
          </div>
        </slot>
      </div>
    </section>

    <section class="passions-section mb-12">
      <h2 class="text-2xl font-bold my-8 text-center text-ink">
        {{ passionsTitle || text('passions') }}
      </h2>
      <div class="grid grid-cols-1 gap-4 @lg:grid-cols-2">
        <slot name="passions">
          <div
            v-for="(passion, index) in passions"
            :key="passion.title"
            class="passion-card rounded-lg bg-tone-50 p-4 text-center transition-all duration-300"
            :class="{ '@lg:col-span-2': index % 2 === 0 && index === passions.length - 1 }"
          >
            <div class="mb-3 text-4xl leading-none">
              {{ passion.icon }}
            </div>
            <h4 class="text-lg font-semibold mb-2 text-center text-ink">
              {{ passion.title }}
            </h4>
            <p class="text-tone-600 text-center m-0">
              {{ passion.description }}
            </p>
          </div>
        </slot>
      </div>
    </section>

    <ProjectSlider
      :items="experienceItems"
      :title="experiencesTitle"
    />

    <section
      class="enterprise-section border-y-[5px] border-tone py-4 rounded-[5px] bg-tone-100 p-2"
    >
      <h2 class="text-2xl font-bold my-2 text-center text-ink">
        {{ enterpriseTitle || text('enterprise_purposes') }}
      </h2>
      <div class="flex flex-col p-2 gap-6 text-balance">
        <slot name="enterprise">
          <div>
            <h4 class="text-2xl font-semibold m-0 mb-2 text-ink">
              {{ text('about.mission') }}
            </h4>
            <p class="text-tone-800 text-balance leading-relaxed m-0">
              {{ enterprise?.mission }}
            </p>
          </div>
          <div>
            <h4 class="text-2xl font-semibold m-0 mb-2 text-ink">
              {{ text('about.vision') }}
            </h4>
            <p class="text-tone-800 text-balance leading-relaxed m-0">
              {{ enterprise?.vision }}
            </p>
          </div>
          <div>
            <h4 class="text-2xl font-semibold m-0 mb-2 text-ink">
              {{ text('about.services') }}
            </h4>
            <div class="grid grid-rows-3 gap-2">
              <div
                v-for="service in enterprise?.services"
                :key="service.name"
                class="bg-tone-200 text-ink rounded-lg flex items-start gap-3 p-3"
              >
                <div class="text-2xl w-10 grow-0 shrink-0">
                  <UIcon
                    v-if="service.iconName"
                    :name="service.iconName"
                  />
                  <template v-else>
                    {{ service.icon }}
                  </template>
                </div>
                <div>
                  <h5 class="font-semibold text-ink">
                    {{ service.name }}
                  </h5>
                  <p class="text-sm text-tone-800 m-0 text-balance @sm:pr-20">
                    {{ service.description }}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </slot>
      </div>
    </section>

    <section>
      <slot />
    </section>
  </div>
</template>

<script setup lang="ts">
interface SkillCategory {
  category: string
  iconName: string
  icon: string
  items: string[]
}

interface Technology {
  name: string
  iconName: string
  level: string
}

interface TechStackCategory {
  category: string
  technologies: Technology[]
}

interface Passion {
  title: string
  icon: string
  description: string
}

interface Service {
  name: string
  icon?: string
  iconName?: string
  description: string
}

interface Enterprise {
  mission: string
  vision: string
  services: Service[]
}

export interface Experience {
  id: string
  title: string
  organization?: string
  description: string
  icons?: string[]
}

interface ProfileData {
  title: string
  description: string
  skills: SkillCategory[]
  techStack: TechStackCategory[]
  passions: Passion[]
  enterprise?: Enterprise
  experiences?: Experience[]
}

const props = withDefaults(defineProps<Partial<ProfileData> & {
  skillsTitle?: string
  stackTitle?: string
  passionsTitle?: string
  enterpriseTitle?: string
  experiencesTitle?: string
}>(), {
  title: '',
  description: '',
  skillsTitle: '',
  stackTitle: '',
  passionsTitle: '',
  enterpriseTitle: '',
  experiencesTitle: '',
  skills: () => [],
  techStack: () => [],
  passions: () => [],
})

const { text } = useContentText()
const experienceItems = computed(() => Array.isArray(props.experiences) ? props.experiences : undefined)
</script>

<style scoped>
.about-container {
  animation: fadeInAndSlide 0.6s ease-in-out;
}

/* preset-icons scale 1 : 1em, baseline, couleurs du SVG. */
.tech-logo {
  vertical-align: baseline;
}

.profile-info :deep(h1) {
  margin: 0 0 1rem;
  font-size: 1.5rem;
  text-decoration: underline;
  text-decoration-color: #6b7280;
}

.profile-info :deep(p) {
  font-size: 1.125rem;
  line-height: 1.625;
  text-wrap: balance;
}

@container (min-width: 1024px) {
  .profile-info :deep(h1) {
    font-size: 1.875rem;
  }
}
</style>
