import { notFound } from "next/navigation";
import { ThreeDFrameworkConsumer } from "./ThreeDFrameworkConsumer";

export default function ThreeDFrameworkDevelopmentPage(){
  if(process.env.NODE_ENV==="production")notFound();
  return <ThreeDFrameworkConsumer/>;
}
