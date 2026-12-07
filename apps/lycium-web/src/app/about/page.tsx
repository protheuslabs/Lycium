import CatalogFooter from "../../components/CatalogFooter/CatalogFooter";
import TopBar from "../../components/TopBar/TopBar";

export const metadata = {
  title: "About Us | Lycium",
  description: "Lycium's mission to make rigorous, structured education universally accessible.",
};

export default function AboutPage() {
  return <div className="legal-shell">
    <TopBar />
    <main className="legal-page" id="main-content" tabIndex={-1}>
      <article className="legal-document about-document">
        <h1>Education for a Changing World</h1>
        <p className="legal-summary">Our mission is to make rigorous, structured education universally accessible, empowering people to genuinely understand, master, and apply knowledge throughout their lives.</p>

        <p>Knowledge has never been more accessible. Yet acquiring a rigorous, coherent education remains difficult, expensive, and increasingly disconnected from a rapidly changing world.</p>
        <p>Artificial intelligence presents both an unprecedented opportunity to improve education and a risk of substituting generated answers for genuine understanding.</p>
        <p>We believe education should develop independent thinkers, not merely capable users of technology.</p>
        <p>Lycium exists to make rigorous, structured education universally accessible. We aim to organize human knowledge into meaningful learning pathways, develop exceptional instructional experiences, and empower individuals to understand and demonstrate what they have learned.</p>

        <section className="legal-section" aria-labelledby="about-beliefs">
          <h2 id="about-beliefs">We believe that</h2>
          <ul>
            <li>Access to information should be accompanied by the structure necessary to understand it.</li>
            <li>Education should prioritize mastery over memorization and credentials alone.</li>
            <li>Artificial intelligence should strengthen human reasoning rather than replace it.</li>
            <li>High-quality instruction should not be restricted by geography, institutional access, or economic circumstances.</li>
            <li>Education should be a lifelong pursuit, not a finite stage of life.</li>
          </ul>
        </section>

        <section className="legal-section" aria-labelledby="about-vision">
          <h2 id="about-vision">Our long-term vision</h2>
          <p>Our long-term vision is a world in which anyone can pursue a rigorous education in any discipline, understand how their knowledge connects to other fields, and confidently demonstrate their capabilities.</p>
        </section>
        <p className="about-closing">Knowledge is abundant. Understanding should be too.</p>
      </article>
    </main>
    <CatalogFooter />
  </div>;
}
