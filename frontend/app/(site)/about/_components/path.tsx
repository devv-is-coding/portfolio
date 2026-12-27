import type { ReactNode } from "react";
import { Markdown } from "@/components/markdown";
import { PageTurner } from "@/components/site/page-turner";
import { PictureSet } from "@/components/site/picture-set";
import { Tile } from "@/components/site/tile";
import type { Certification, Education, Experience } from "@/lib/api/public";
import { formatLongPeriod, formatMonthYear } from "@/lib/format";
import { largePictures } from "@/lib/large-pictures";
import { startYear } from "@/lib/path";
import styles from "./about.module.css";

type PathProps = { experiences: readonly Experience[]; education: readonly Education[]; certifications: readonly Certification[] };

/** Jobs, schools and certificates, each with its year. */
export function Path({ experiences, education, certifications }: PathProps) {
  const withPicture = certifications.filter(({ image }) => image);
  const certificates = withPicture.flatMap(({ name, image }) => (image ? [{ ...image, alt_text: image.alt_text ?? `${name} certificate` }] : []));
  return (
    <Tile className={styles.path} aria-label="Experience and education">
      <PictureSet name="Certificates" pictures={largePictures("Certificates", certificates)}>
        <PageTurner id="path" label="Experience and education" kind="list" columns={2}>
          {experiences.length > 0 && <h2>Experience</h2>}
          {experiences.map((job) => (
            <Entry
              key={job.id}
              year={startYear(job.start_date)}
              title={job.position}
              place={[job.company, job.location].filter(Boolean).join(", ")}
              period={[formatLongPeriod(job.start_date, job.end_date), job.employment_type?.toLowerCase()].filter(Boolean).join(", ")}
              text={job.description}
            />
          ))}
          {education.length > 0 && <h2>Education</h2>}
          {education.map((school) => {
            const studied = [school.degree, school.field_of_study].filter(Boolean).join(", ");
            return (
              <Entry
                key={school.id}
                year={startYear(school.start_date)}
                title={studied || school.institution}
                place={studied ? school.institution : ""}
                period={formatLongPeriod(school.start_date, school.end_date) ?? ""}
                text={school.description}
              />
            );
          })}
          {certifications.length > 0 && <h2>Certifications</h2>}
          {certifications.map((certificate) => (
            <Entry
              key={certificate.id}
              year={startYear(certificate.issued_at)}
              title={certificate.name}
              place={certificate.issuing_organization ?? ""}
              period={[
                certificate.issued_at && formatMonthYear(certificate.issued_at),
                certificate.expires_at && `${certificate.is_expired ? "Expired" : "Valid until"} ${formatMonthYear(certificate.expires_at)}`,
              ]
                .filter(Boolean)
                .join(". ")}
            >
              <CertificateLinks certificate={certificate} index={withPicture.indexOf(certificate)} />
            </Entry>
          ))}
        </PageTurner>
      </PictureSet>
    </Tile>
  );
}

type EntryProps = { year: string | null; title: string; place: string; period: string; text?: string | null; children?: ReactNode };

function Entry({ year, title, place, period, text, children }: EntryProps) {
  return (
    <section className={styles.entry}>
      <b className={styles.year}>{year}</b>
      <div>
        <h3>{title}</h3>
        {place && <p className={styles.place}>{place}</p>}
        {period && <p className={styles.place}>{period}</p>}
        {text && (
          <Markdown minHeading={4} className={styles.text}>
            {text}
          </Markdown>
        )}
        {children}
      </div>
    </section>
  );
}

/** `index`: the picture's place in the set; -1 without one. */
function CertificateLinks({ certificate, index }: { certificate: Certification; index: number }) {
  const { credential_url: href, image, name } = certificate;
  if (!href && !image) {
    return null;
  }
  return (
    <p className={styles.links}>
      {image && (
        <a href={image.url} data-picture={index}>
          View certificate<span className="sr-only">: {name}</span>
        </a>
      )}
      {href && (
        <a href={href} target="_blank" rel="noopener noreferrer">
          See the credential<span className="sr-only">: {name} (opens a new tab)</span>
        </a>
      )}
    </p>
  );
}
