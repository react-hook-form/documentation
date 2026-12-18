import { memo, useState } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import type { DevToolProps } from "react-hook-form/devtools"
import { Animate } from "react-simple-animate"
import { useStateMachine } from "little-state-machine"
import type { FieldValues, UseFormReturn } from "react-hook-form"
import home from "../data/home"
import generic from "../data/generic"
import buttonStyles from "../styles/button.module.css"
import clsx from "clsx"
import HomeSection from "./HomeSection"
import typographyStyles from "../styles/typography.module.css"
import FormFields from "./FormFields"
import goToBuilder from "./utils/goToBuilder"
import styles from "./Form.module.css"

// Loaded only after the visitor turns it on, so the home page bundle doesn't grow.
const DevTool = dynamic<DevToolProps>(
  () => import("react-hook-form/devtools").then((mod) => mod.DevTool),
  { ssr: false }
)

const animationProps = {
  start: {
    opacity: 0,
  },
  end: {
    opacity: 1,
  },
  duration: 0.8,
}

function Form({
  onSubmit,
  submitData,
  toggleBuilder,
  formUpdated,
  methods,
  devTool,
}: {
  onSubmit: (data: Record<string, unknown>) => void
  submitData: Record<string, unknown>
  toggleBuilder: (state: boolean) => void
  formUpdated: boolean
  methods: UseFormReturn<FieldValues, Record<string, unknown>>
  devTool?: boolean
}) {
  const { register, handleSubmit, watch, formState, reset, control } = methods
  const [showDevTool, setShowDevTool] = useState(false)

  const touched = Object.keys(formState.touchedFields)
  const {
    state: { formData },
  } = useStateMachine()

  const errors = formState.errors

  const content = (
    <>
      {!devTool && formUpdated && (
        <Animate
          play={formUpdated}
          start={{ opacity: 0, transform: "translateY(20px)" }}
          end={{ opacity: 1 }}
          delay={1.5}
          render={({ style }) => (
            <p style={{ marginBottom: 20, ...style }}>
              <b className={typographyStyles.note}>Note:</b> your form has been
              updated.
            </p>
          )}
        />
      )}
      <div className={clsx(styles.wrapper, !devTool && styles.homeDemo)}>
        {/* eslint-disable-next-line @typescript-eslint/no-misused-promises */}
        <form className={styles.demoForm} onSubmit={handleSubmit(onSubmit)}>
          <h3 className={typographyStyles.title} style={{ marginTop: 40 }}>
            Example
          </h3>

          <FormFields formData={formData} errors={errors} register={register} />

          <button className={buttonStyles.pinkButton}>
            {home.liveDemo.submit}
          </button>

          {!devTool && (
            <>
              <h3
                className={typographyStyles.title}
                style={{
                  fontSize: 14,
                  maxWidth: "80%",
                  margin: "0 auto",
                }}
              >
                or
              </h3>

              <button
                className={buttonStyles.darkButton}
                type="button"
                onClick={() => {
                  reset()
                  toggleBuilder(true)
                  goToBuilder()
                }}
              >
                {generic.edit}
              </button>
            </>
          )}
        </form>

        {!devTool && (
          <>
            <section>
              <h3 className={typographyStyles.title}>
                {home.liveDemo.watchTitle}
              </h3>
              <p>ⓘ {home.liveDemo.watch}</p>
              <Animate
                play={Object.keys(watch()).length > 0}
                {...animationProps}
                render={({ style }) => (
                  <pre className={styles.code} style={style}>
                    {JSON.stringify(watch(), null, 2)}
                  </pre>
                )}
              />
            </section>
            <section>
              <h3 className={typographyStyles.title}>
                {home.liveDemo.errorTitle}
              </h3>
              <p>ⓘ {home.liveDemo.error}</p>
              <Animate {...animationProps} play={!!Object.keys(errors).length}>
                <pre className={styles.code}>
                  {Object.keys(errors).length > 0 &&
                    JSON.stringify(
                      Object.entries(errors).reduce<Record<string, unknown>>(
                        // @ts-expect-error needed for previous
                        // eslint-disable-next-line @typescript-eslint/no-unused-vars
                        (previous, [key, { ref, ...rest }]) => {
                          previous[key] = rest
                          return previous
                        },
                        {}
                      ),
                      null,
                      2
                    )}
                </pre>
              </Animate>
            </section>

            <section>
              <h3 className={typographyStyles.title}>
                {home.liveDemo.touchedTitle}
              </h3>
              <p>ⓘ {home.liveDemo.touched}</p>
              <Animate
                play={!!touched.length}
                {...animationProps}
                render={({ style }) => (
                  <pre className={styles.code} style={style}>
                    {JSON.stringify(touched, null, 2)}
                  </pre>
                )}
              />
            </section>

            {!!Object.keys(submitData).length && (
              <section>
                <h3 className={typographyStyles.title}>
                  {home.liveDemo.submit}
                </h3>
                <Animate
                  play={!!Object.keys(submitData).length}
                  {...animationProps}
                  render={({ style }) => (
                    <pre className={styles.code} style={style}>
                      {Object.keys(submitData).length > 0 &&
                        JSON.stringify(submitData, null, 2)}
                    </pre>
                  )}
                />
              </section>
            )}
          </>
        )}
      </div>
    </>
  )

  if (devTool) return content

  return (
    <HomeSection
      eyebrow="Try it"
      title={generic.liveDemo}
      lead={home.liveDemo.description}
      wide
    >
      {content}

      <div className={styles.devToolBar}>
        <button
          type="button"
          className={clsx(styles.toggle, showDevTool && styles.toggleOn)}
          aria-pressed={showDevTool}
          onClick={() => setShowDevTool((v) => !v)}
        >
          <span className={styles.switch} aria-hidden />
          {showDevTool ? home.liveDemo.devToolOn : home.liveDemo.devToolOff}
        </button>
        <p className={styles.devToolHint}>
          {showDevTool
            ? home.liveDemo.devToolOnHint
            : home.liveDemo.devToolHint}{" "}
          <Link href="/dev-tools">{home.liveDemo.devToolLink}</Link>
        </p>
      </div>

      {showDevTool && <DevTool control={control} />}
    </HomeSection>
  )
}

export default memo(Form)
