export default `import { useForm } from "react-hook-form";
import { DevTool } from "react-hook-form/devtools";

export default function App() {
  const { register, control, handleSubmit } = useForm({
    mode: "onChange",
  });

  return (
    <>
      <form onSubmit={handleSubmit((data) => console.log(data))}>
        <label htmlFor="firstName">First name</label>
        <input id="firstName" {...register("firstName", { required: true })} />

        <input type="submit" />
      </form>

      <DevTool control={control} /> {/* set up the DevTool */}
    </>
  );
}
`
