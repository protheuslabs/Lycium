import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

const resultSelector = ".utility-chem-result output";
const errorSelector = ".utility-chemistry [role=alert]";

test("fraction calculator converts repeating decimals exactly", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/fraction-calculator");
  await page.getByLabel("First fraction").fill("0.(3)");
  await page.getByLabel("Second fraction").fill("0.(6)");
  await expect(page.locator(resultSelector)).toHaveText("1 = 1");
});
test("fraction result marks rounded decimal equivalents as approximate", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/fraction-calculator");
  await page.getByLabel("First fraction").fill("1/3");
  await page.getByLabel("Second fraction").fill("0");
  await expect(page.locator(resultSelector)).toHaveText("1/3 ≈ 0.3333333333");
  await page.getByLabel("First fraction").fill("3/8");
  await expect(page.locator(resultSelector)).toHaveText("3/8 = 0.375");
});
test("vector magnitude overflow produces a range error", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/vector-calculator");
  await page.getByLabel("Operation").selectOption("magnitude");
  await page.getByRole("group", { name: "Vector A" }).getByLabel("x", {exact:true}).fill("1.7e308");
  await page.getByRole("group", { name: "Vector A" }).getByLabel("y", {exact:true}).fill("1.7e308");
  await expect(page.locator(resultSelector)).toHaveText("—");
  await expect(page.locator(errorSelector)).toContainText("numeric range");
});
test("vector diagram scales subunit vectors with a finite visible arrow", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/vector-calculator");
  await page.getByLabel("Operation").selectOption("magnitude");
  const vector = page.getByRole("group", { name: "Vector A" });
  await vector.getByLabel("x", {exact:true}).fill("0.001");
  await expect(page.locator(resultSelector)).toHaveText("0.001");
  const chart = page.getByRole("img", {name:/Coordinate diagram showing vector A/});
  await expect(chart.locator('line[stroke="#3b82f6"]')).toHaveAttribute("x2", "236");
  await vector.getByLabel("x", {exact:true}).fill("1.7e308");
  await vector.getByLabel("z", {exact:true}).fill("-1.7e308");
  await expect(chart.locator('line[stroke="#3b82f6"]')).toHaveAttribute("x2", "236");
});
test("quadratic preview keeps the vertex and distant intercepts in view and plots complex-root equations", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/quadratic-solver");
  await page.getByLabel("b", {exact:true}).fill("-100");
  await page.getByLabel("c", {exact:true}).fill("2499");
  await expect(page.locator(resultSelector)).toHaveText("x = 49; x = 51");
  await expect(page.getByRole("img",{name:/Parabola preview.*48\.75 to 51\.25/})).toBeVisible();
  await expect(page.getByText("Vertex (50, -1)",{exact:true})).toBeVisible();
  await page.getByLabel("c", {exact:true}).fill("2501");
  await expect(page.getByText("Complex roots: the parabola does not cross the x-axis.")).toBeVisible();
  await expect(page.getByRole("img",{name:/Parabola preview/})).toBeVisible();
  await expect(page.getByText("Vertex (50, 1)",{exact:true})).toBeVisible();
});
test("kinematics carries calculated quantities into a new solve-for selection", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/kinematics-calculator");
  await page.getByLabel("Solve for").selectOption("time");
  await expect(page.getByRole("textbox",{name:"Final velocity v (m/s)",exact:true})).toHaveValue("19.62");
  await expect(page.locator(resultSelector)).toHaveText("2 s");
  await page.getByLabel("Equation").selectOption("displacement");
  await expect(page.locator(resultSelector)).toHaveText("19.62 m");
});
test("kinematics rejects nonfinite companion charts", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/kinematics-calculator");
  await page.getByRole("textbox",{name:"Initial velocity u (m/s)",exact:true}).fill("1e200");
  await page.getByRole("textbox",{name:"Acceleration a (m/s²)",exact:true}).fill("0");
  await page.getByRole("textbox",{name:"Time t (s)",exact:true}).fill("1e200");
  await expect(page.locator(errorSelector)).toContainText("numeric range");
  await expect(page.locator(resultSelector)).toHaveText("—");
  await expect(page.getByRole("img",{name:/Position vs\. time/})).toHaveCount(0);
});
test("stress calculator requires actual load and extension entries rather than implicit zero", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/stress-strain-calculator");
  await page.getByLabel("Tensile force (N)").fill("");
  await expect(page.locator(errorSelector)).toContainText("every measurement");
  await expect(page.locator(resultSelector)).toHaveText("—");
  await page.getByLabel("Tensile force (N)").fill("0");
  await page.getByLabel("Extension (m)").fill("");
  await expect(page.locator(errorSelector)).toContainText("every measurement");
  await page.getByLabel("Extension (m)").fill("0");
  await expect(page.locator(resultSelector)).toHaveText("Stress 0 MPa · Strain 0 · E undefined at zero strain");
});
test("stress calculator converts specimen units without changing the physical result", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/stress-strain-calculator");
  await page.getByLabel("Specimen units").selectOption("laboratory");
  await expect(page.getByLabel("Cross-sectional area (mm²)")).toHaveValue("100");
  await expect(page.getByLabel("Original length (mm)")).toHaveValue("1000");
  await expect(page.getByLabel("Extension (mm)")).toHaveValue("0.5");
  await expect(page.locator(resultSelector)).toHaveText("Stress 10 MPa · Strain 0.0005 · E 20 GPa");
  await expect(page.getByRole("img",{name:/length 1000 mm, area 100 mm²/})).toBeVisible();
  await page.getByLabel("Extension (mm)").fill("1");
  await expect(page.locator(resultSelector)).toHaveText("Stress 10 MPa · Strain 0.001 · E 10 GPa");
  await page.getByLabel("Specimen units").selectOption("si");
  await expect(page.getByLabel("Extension (m)")).toHaveValue("0.001");
});
test("descriptive statistics distinguish sample and population dispersion", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/descriptive-statistics");
  await page.getByLabel("Data values").fill("1, 2, 3");
  await expect(page.locator(resultSelector)).toContainText("Population variance: 0.66666667");
  await expect(page.locator(resultSelector)).toContainText("Sample variance: 1");
  await expect(page.locator(resultSelector)).toContainText("Sample standard deviation: 1");
  await page.getByLabel("Data values").fill("7");
  await expect(page.locator(resultSelector)).toContainText("Sample variance: undefined (n < 2)");
});
