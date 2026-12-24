import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import type { FieldErrors } from "react-hook-form"
import type { DevToolProps } from "react-hook-form/devtools"
import clsx from "clsx"
import dynamic from "next/dynamic"
import { PrismSyntaxHighlight } from "./mdx/code"
import copyClipBoard from "./utils/copyClipBoard"
import resolvers from "../data/resolvers"
import styles from "./FormPlayground.module.css"

// Loaded only after the visitor turns it on, so the home page bundle doesn't grow.
const DevTool = dynamic<DevToolProps<FormValues>>(
  () => import("react-hook-form/devtools").then((mod) => mod.DevTool),
  { ssr: false }
)

const MODES = ["onSubmit", "onBlur", "onChange", "onTouched", "all"] as const
type Mode = (typeof MODES)[number]

const VALIDATIONS = ["built-in", "resolver"] as const
type Validation = (typeof VALIDATIONS)[number]

type Rules = {
  firstNameRequired: boolean
  firstNameMinLength: boolean
  emailRequired: boolean
  emailPattern: boolean
  ageMin: boolean
}

type FormValues = { firstName: string; email: string; age: number }

const RULE_LABELS: { key: keyof Rules; field: string; label: string }[] = [
  { key: "firstNameRequired", field: "firstName", label: "required" },
  { key: "firstNameMinLength", field: "firstName", label: "minLength: 2" },
  { key: "emailRequired", field: "email", label: "required" },
  { key: "emailPattern", field: "email", label: "pattern: email" },
  { key: "ageMin", field: "age", label: "min: 18" },
]

// Adds the DevTool lines to the generated example when it is switched on.
function withDevTool(code: string, devTool: boolean) {
  if (!devTool) return code
  return code
    .replace(
      `import { useForm } from "react-hook-form"\n`,
      `import { useForm } from "react-hook-form"\nimport { DevTool } from "react-hook-form/devtools"\n`
    )
    .replace(`    handleSubmit,\n`, `    handleSubmit,\n    control,\n`)
    .replace(
      /  return \(\n([\s\S]*)    <\/form>\n  \)\n\}$/,
      (_, form: string) =>
        `  return (\n    <>\n${form
          .split("\n")
          .map((line) => (line ? `  ${line}` : line))
          .join(
            "\n"
          )}      </form>\n      <DevTool control={control} />\n    </>\n  )\n}`
    )
}

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/

// register() merges new options over the previous ones, so a rule that is
// switched off must be passed as undefined rather than omitted.
function buildOptions(rules: Rules) {
  return {
    firstName: {
      required: rules.firstNameRequired ? "First name is required" : undefined,
      minLength: rules.firstNameMinLength
        ? { value: 2, message: "Min length is 2" }
        : undefined,
    },
    email: {
      required: rules.emailRequired ? "Email is required" : undefined,
      pattern: rules.emailPattern
        ? { value: EMAIL_PATTERN, message: "Invalid email" }
        : undefined,
    },
    age: {
      valueAsNumber: true as const,
      min: rules.ageMin ? { value: 18, message: "Must be 18+" } : undefined,
    },
  }
}

function buildCode(mode: Mode, rules: Rules) {
  const opts = (entries: (string | false)[]) => {
    const list = entries.filter((e): e is string => !!e)
    return list.length
      ? `, {\n${list.map((e) => `          ${e},`).join("\n")}\n        }`
      : ""
  }
  const firstName = opts([
    rules.firstNameRequired && `required: "First name is required"`,
    rules.firstNameMinLength &&
      `minLength: { value: 2, message: "Min length is 2" }`,
  ])
  const email = opts([
    rules.emailRequired && `required: "Email is required"`,
    rules.emailPattern &&
      `pattern: { value: /^\\S+@\\S+\\.\\S+$/, message: "Invalid email" }`,
  ])
  const age = opts([
    `valueAsNumber: true`,
    rules.ageMin && `min: { value: 18, message: "Must be 18+" }`,
  ])

  return `import { useForm } from "react-hook-form"

export default function App() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm(${mode === "onSubmit" ? "" : `{ mode: "${mode}" }`})

  return (
    <form onSubmit={handleSubmit(console.log)}>
      <input
        {...register("firstName"${firstName})}
      />
      <p>{errors.firstName?.message}</p>

      <input
        {...register("email"${email})}
      />
      <p>{errors.email?.message}</p>

      <input
        type="number"
        {...register("age"${age})}
      />
      <p>{errors.age?.message}</p>

      <button type="submit">Submit</button>
    </form>
  )
}`
}

// Break long chains one call per line, the way Prettier prints them
function printField(name: string, schema: string) {
  const line = `  ${name}: ${schema},`
  if (line.length <= 64) return line

  const calls: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < schema.length; i++) {
    if (schema[i] === "(") depth++
    if (schema[i] === ")") depth--
    if (schema[i] === "." && depth === 0) {
      calls.push(schema.slice(start, i))
      start = i
    }
  }
  calls.push(schema.slice(start))

  return `  ${name}: ${calls[0]}\n${calls
    .slice(1)
    .map((call) => `    ${call}`)
    .join("\n")},`
}

// The same rules as buildCode, written as a Zod schema. Empty optional
// fields are allowed through so it behaves like the register rules.
function buildResolverCode(mode: Mode, rules: Rules) {
  const string = (required: string | false, checks: (string | false)[]) => {
    const list = checks.filter((c): c is string => !!c)
    const schema = `z.string()${required ? `.min(1, "${required}")` : ""}${list.join("")}`
    return !required && list.length ? `${schema}.or(z.literal(""))` : schema
  }
  const firstName = string(
    rules.firstNameRequired && "First name is required",
    [rules.firstNameMinLength && `.min(2, "Min length is 2")`]
  )
  const email = string(rules.emailRequired && "Email is required", [
    rules.emailPattern && `.regex(/^\\S+@\\S+\\.\\S+$/, "Invalid email")`,
  ])
  // An empty number input gives NaN with valueAsNumber
  const age = `z.number()${rules.ageMin ? `.min(18, "Must be 18+")` : ""}.or(z.nan())`
  const options = [
    mode !== "onSubmit" && `mode: "${mode}"`,
    "resolver: zodResolver(schema)",
  ].filter((o): o is string => !!o)

  return `import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"

const schema = z.object({
${printField("firstName", firstName)}
${printField("email", email)}
${printField("age", age)}
})

export default function App() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
${options.map((o) => `    ${o},`).join("\n")}
  })

  return (
    <form onSubmit={handleSubmit(console.log)}>
      <input {...register("firstName")} />
      <p>{errors.firstName?.message}</p>

      <input {...register("email")} />
      <p>{errors.email?.message}</p>

      <input
        type="number"
        {...register("age", { valueAsNumber: true })}
      />
      <p>{errors.age?.message}</p>

      <button type="submit">Submit</button>
    </form>
  )
}`
}

const pickErrors = (errors: FieldErrors<FormValues>) =>
  Object.fromEntries(
    Object.entries(errors).map(([name, error]) => [
      name,
      { type: error?.type, message: error?.message },
    ])
  )

function LiveForm({
  mode,
  rules,
  devTool,
  onSubmitted,
}: {
  mode: Mode
  rules: Rules
  devTool: boolean
  onSubmitted: (values?: FormValues) => void
}) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    trigger,
    formState: {
      errors,
      isDirty,
      dirtyFields,
      touchedFields,
      isValid,
      isSubmitted,
      submitCount,
    },
  } = useForm<FormValues>({ mode })
  const options = buildOptions(rules)

  // Re-run validation when rules change so the errors reflect them.
  const rulesKey = JSON.stringify(rules)
  useEffect(() => {
    if (isSubmitted || mode !== "onSubmit") trigger()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rulesKey])

  const state = {
    errors: pickErrors(errors),
    isDirty,
    dirtyFields,
    touchedFields,
    isValid,
    submitCount,
  }

  return (
    <>
      <form
        className={styles.form}
        onSubmit={(e) => void handleSubmit((values) => onSubmitted(values))(e)}
        noValidate
      >
        <label>
          <span>First name</span>
          <input
            placeholder="Ada"
            aria-invalid={!!errors.firstName}
            {...register("firstName", options.firstName)}
          />
          <small>{errors.firstName?.message}</small>
        </label>
        <label>
          <span>Email</span>
          <input
            placeholder="ada@example.com"
            aria-invalid={!!errors.email}
            {...register("email", options.email)}
          />
          <small>{errors.email?.message}</small>
        </label>
        <label>
          <span>Age</span>
          <input
            type="number"
            placeholder="18"
            aria-invalid={!!errors.age}
            {...register("age", options.age)}
          />
          <small>{errors.age?.message}</small>
        </label>
        <div className={styles.formActions}>
          <button type="submit" className={styles.submit}>
            Submit
          </button>
          <button
            type="button"
            className={styles.reset}
            onClick={() => {
              reset()
              onSubmitted()
            }}
          >
            Reset
          </button>
        </div>
      </form>

      <div className={styles.stateLabel}>formState</div>
      <PrismSyntaxHighlight className="language-json">
        {JSON.stringify(state, null, 2)}
      </PrismSyntaxHighlight>

      {devTool && <DevTool control={control} />}
    </>
  )
}

export default function FormPlayground() {
  const [mode, setMode] = useState<Mode>("onSubmit")
  const [validation, setValidation] = useState<Validation>("built-in")
  const [rules, setRules] = useState<Rules>({
    firstNameRequired: true,
    firstNameMinLength: true,
    emailRequired: true,
    emailPattern: true,
    ageMin: false,
  })
  const [devTool, setDevTool] = useState(false)
  const [submitted, setSubmitted] = useState<FormValues>()
  const [copied, setCopied] = useState(false)
  const code = withDevTool(
    validation === "resolver"
      ? buildResolverCode(mode, rules)
      : buildCode(mode, rules),
    devTool
  )

  useEffect(() => {
    if (!copied) return
    const id = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(id)
  }, [copied])

  return (
    <div className={styles.playground}>
      <div className={styles.toolbar}>
        <div className={styles.toolbarGroup}>
          <span className={styles.toolbarLabel}>mode</span>
          <div className={styles.segmented} role="radiogroup" aria-label="mode">
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                className={clsx(mode === m && styles.segmentActive)}
                onClick={() => {
                  setMode(m)
                  setSubmitted(undefined)
                }}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.toolbarGroup}>
          <span className={styles.toolbarLabel}>validation</span>
          <div
            className={styles.segmented}
            role="radiogroup"
            aria-label="validation"
          >
            {VALIDATIONS.map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={validation === v}
                className={clsx(validation === v && styles.segmentActive)}
                onClick={() => setValidation(v)}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.toolbarGroup}>
          <span className={styles.toolbarLabel}>devtool</span>
          <div
            className={styles.segmented}
            role="radiogroup"
            aria-label="devtool"
          >
            {[false, true].map((on) => (
              <button
                key={String(on)}
                type="button"
                role="radio"
                aria-checked={devTool === on}
                className={clsx(devTool === on && styles.segmentActive)}
                onClick={() => setDevTool(on)}
              >
                {on ? "on" : "off"}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.toolbarGroup}>
          <span className={styles.toolbarLabel}>rules</span>
          <div className={styles.chips}>
            {RULE_LABELS.map(({ key, field, label }) => (
              <button
                key={key}
                type="button"
                aria-pressed={rules[key]}
                className={clsx(styles.chip, rules[key] && styles.chipOn)}
                onClick={() => setRules((r) => ({ ...r, [key]: !r[key] }))}
              >
                <span className={styles.chipField}>{field}</span> {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.panes}>
        <div className={styles.codePane}>
          <div className={styles.paneHeader}>
            <span className={styles.dots} aria-hidden>
              <i />
              <i />
              <i />
            </span>
            <span>App.tsx</span>
            <button
              type="button"
              className={styles.copy}
              onClick={() =>
                void copyClipBoard(code).then(() => setCopied(true))
              }
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <PrismSyntaxHighlight
            className="language-tsx"
            scrollLabel="App.tsx code"
          >
            {code}
          </PrismSyntaxHighlight>
        </div>

        <div className={styles.previewPane}>
          <div className={styles.paneHeader}>
            <span className={styles.live} aria-hidden />
            <span>Live preview</span>
            {devTool && (
              <span className={styles.devToolHint}>
                DevTool: pink button, top right ↗
              </span>
            )}
          </div>
          <div className={styles.previewBody}>
            <LiveForm
              key={mode}
              mode={mode}
              rules={rules}
              devTool={devTool}
              onSubmitted={setSubmitted}
            />
            {submitted && (
              <>
                <div className={styles.stateLabel}>submitted values</div>
                <PrismSyntaxHighlight className="language-json">
                  {JSON.stringify(submitted, null, 2)}
                </PrismSyntaxHighlight>
              </>
            )}
          </div>
        </div>
      </div>

      {validation === "resolver" && (
        <div className={styles.resolvers}>
          <span className={styles.toolbarLabel}>
            Not using Zod? Swap the import for your schema library:
          </span>
          <ul className={styles.chips}>
            {resolvers.map(({ name, path, url }) => (
              <li key={path}>
                <a
                  className={clsx(styles.chip, styles.chipOn)}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`@hookform/resolvers/${path}`}
                >
                  {name}
                </a>
              </li>
            ))}
          </ul>
          <a
            className={styles.resolversMore}
            href="https://github.com/react-hook-form/resolvers"
            target="_blank"
            rel="noopener noreferrer"
          >
            @hookform/resolvers →
          </a>
        </div>
      )}
    </div>
  )
}
