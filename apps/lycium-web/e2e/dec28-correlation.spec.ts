import { expect, test } from "@playwright/test";
test("correlation stays correct for large and small representable spreads", async ({page}) => {
  await page.goto("/Lycium/utilities/correlation-regression");
  const input=page.getByRole("textbox",{name:"Paired numeric data (CSV with x,y columns)"});
  for(const magnitude of ["1e100","1e-100"]){
    await input.fill(`x,y\n-${magnitude},-${magnitude}\n0,0\n${magnitude},${magnitude}`);
    await expect(page.getByText("r = 1.0000",{exact:true})).toBeVisible();
    await expect(page.getByText("R² = 1.0000",{exact:true})).toBeVisible();
  }
});
