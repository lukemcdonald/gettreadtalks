import type { StudyPart } from '@/features/talks/utils';
import type { ReactNode } from 'react';
import type { Components } from 'react-markdown';

import {
  Document,
  Font,
  Image,
  Link,
  Page,
  renderToBuffer,
  StyleSheet,
  Text,
  View,
} from '@react-pdf/renderer';
import path from 'node:path';
import QRCode from 'qrcode';
import Markdown from 'react-markdown';

import { rehypePreparePdf } from '@/features/talks/study-guide-markdown';
import {
  STUDY_MARKDOWN_ELEMENTS,
  getStudyGuideSides,
} from '@/features/talks/utils';

// PDFs can't read theme tokens. Pure neutral grays; the logo carries the only color.
const BLACK = '#0a0a0a';
const GRAY = '#525252';
const RULE = '#d4d4d4';

const FONT_SIZE = 10;
/** Blank writing space: about three handwritten lines per question, six for notes. */
const ANSWER_SPACE = 66;
const MIN_NOTES_SPACE = 132;
const SECTION_GAP = 24;
const LOGO_WIDTH = 120;
// public/logo.png is 831 x 113.
const LOGO_HEIGHT = (LOGO_WIDTH * 113) / 831;
const LOGO_PATH = path.join(process.cwd(), 'public/logo.png');

const fontPath = (file: string) =>
  path.join(process.cwd(), 'src/assets/fonts', file);

Font.register({
  family: 'Inter',
  fonts: [
    { src: fontPath('inter-latin-400.ttf') },
    { fontStyle: 'italic', src: fontPath('inter-latin-400-italic.ttf') },
    { fontWeight: 600, src: fontPath('inter-latin-600.ttf') },
  ],
});
Font.registerHyphenationCallback((word) => [word]);

const styles = StyleSheet.create({
  answerSpace: { height: ANSWER_SPACE },
  block: { marginTop: 4 },
  logoLabel: {
    color: GRAY,
    fontSize: 8,
    fontWeight: 600,
    letterSpacing: 1.2,
    marginTop: 6,
    textTransform: 'uppercase',
  },
  header: {
    borderBottomColor: RULE,
    borderBottomWidth: 0.5,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 12,
  },
  itemHeading: { fontWeight: 600, marginTop: 8 },
  listItem: { flexDirection: 'row', marginTop: 4 },
  listItemBody: { flex: 1 },
  listMarker: { color: GRAY, marginTop: 4, width: 14 },
  meta: { color: GRAY, marginTop: 4 },
  intro: { marginTop: SECTION_GAP },
  logo: { height: LOGO_HEIGHT, width: LOGO_WIDTH },
  notes: { flexGrow: 1 },
  notesSpace: { flexGrow: 1, minHeight: MIN_NOTES_SPACE },
  page: {
    color: BLACK,
    fontFamily: 'Inter',
    fontSize: FONT_SIZE,
    lineHeight: 1.45,
    paddingHorizontal: 54,
    paddingVertical: 50,
  },
  qr: { height: 44, width: 44 },
  rule: {
    borderBottomColor: RULE,
    borderBottomWidth: 0.5,
    height: 8,
    marginBottom: 8,
  },
  section: { marginTop: SECTION_GAP },
  sectionHeading: {
    color: GRAY,
    fontSize: 8,
    fontWeight: 600,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  titleBlock: { marginTop: SECTION_GAP },
  title: { fontSize: 20, fontWeight: 600, lineHeight: 1.2 },
});

interface ListItemProps {
  children?: ReactNode;
  node?: { properties: Record<string, unknown> };
}

function ListItem({ children, node }: ListItemProps) {
  return (
    <View style={styles.listItem} wrap={false}>
      <Text style={styles.listMarker}>
        {String(node?.properties.dataMarker)}
      </Text>
      <View style={styles.listItemBody}>{children}</View>
    </View>
  );
}

/** Keeps a heading off the bottom of a page when its first line would not follow. */
const HEADING_PRESENCE_AHEAD = 40;

function ItemHeading({ children }: { children?: ReactNode }) {
  return (
    <Text minPresenceAhead={HEADING_PRESENCE_AHEAD} style={styles.itemHeading}>
      {children}
    </Text>
  );
}

function SectionHeading({ children }: { children?: ReactNode }) {
  return (
    <Text
      minPresenceAhead={HEADING_PRESENCE_AHEAD}
      style={styles.sectionHeading}
    >
      {children}
    </Text>
  );
}

const pdfMarkdownComponents: Components = {
  br: () => <Text>{'\n'}</Text>,
  em: ({ children }) => <Text style={{ fontStyle: 'italic' }}>{children}</Text>,
  h1: SectionHeading,
  h2: SectionHeading,
  h3: ItemHeading,
  h4: ItemHeading,
  h5: ItemHeading,
  h6: ItemHeading,
  hr: () => <View style={styles.rule} />,
  li: ListItem,
  ol: ({ children }) => <View style={styles.block}>{children}</View>,
  p: ({ children }) => <Text style={styles.block}>{children}</Text>,
  strong: ({ children }) => <Text style={{ fontWeight: 600 }}>{children}</Text>,
  ul: ({ children }) => <View style={styles.block}>{children}</View>,
};

const questionMarkdownComponents: Components = {
  ...pdfMarkdownComponents,
  li: ({ children, node }) => (
    <View wrap={false}>
      <ListItem node={node}>{children}</ListItem>
      {node?.properties.dataDepth === 0 ? (
        <View style={styles.answerSpace} />
      ) : null}
    </View>
  ),
};

const REHYPE_PLUGINS = [rehypePreparePdf];

/** No wrapper View: headings need earlier siblings for `minPresenceAhead` to move them off a page bottom. */
function StudyGuidePart({ part }: { part: StudyPart }) {
  return (
    <>
      <View style={styles.section} />
      <Markdown
        allowedElements={STUDY_MARKDOWN_ELEMENTS}
        components={
          part.label?.toLowerCase() === 'questions'
            ? questionMarkdownComponents
            : pdfMarkdownComponents
        }
        rehypePlugins={REHYPE_PLUGINS}
        skipHtml
        unwrapDisallowed
      >
        {part.markdown}
      </Markdown>
    </>
  );
}

function NotesSpace() {
  return (
    <View style={[styles.section, styles.notes]} wrap={false}>
      <Text style={styles.sectionHeading}>Notes</Text>
      <View style={styles.notesSpace} />
    </View>
  );
}

interface StudyGuideDocumentProps {
  qrCodeDataUrl: string;
  showNotes: boolean;
  scripture?: string;
  speakerName: string;
  studyBody: string;
  summary: string | null;
  talkUrl: string;
  title: string;
}

function StudyGuideDocument({
  qrCodeDataUrl,
  scripture,
  showNotes,
  speakerName,
  studyBody,
  summary,
  talkUrl,
  title,
}: StudyGuideDocumentProps) {
  const { back, front } = getStudyGuideSides(studyBody);
  // Same speaker and scripture line as the talk card.
  const byline = [speakerName, scripture].filter(Boolean).join(' · ');
  // The summary's first paragraph is its setting and thesis, a short intro for one page.
  const intro = summary?.split(/\n+/u).find((paragraph) => paragraph.trim());

  return (
    <Document author={speakerName} title={`${title} study guide`}>
      <Page size="LETTER" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Image src={LOGO_PATH} style={styles.logo} />
            <Text style={styles.logoLabel}>Study guide</Text>
          </View>
          <Link src={talkUrl}>
            <Image src={qrCodeDataUrl} style={styles.qr} />
          </Link>
        </View>
        <View style={styles.titleBlock}>
          <Text style={styles.title}>{title}</Text>
          {byline ? <Text style={styles.meta}>{byline}</Text> : null}
        </View>
        {intro ? <Text style={styles.intro}>{intro.trim()}</Text> : null}
        {front.map((part, index) => (
          <StudyGuidePart key={`${index}:${part.label}`} part={part} />
        ))}
      </Page>
      <Page size="LETTER" style={styles.page}>
        {back.map((part, index) => (
          <StudyGuidePart key={`${index}:${part.label}`} part={part} />
        ))}
        {showNotes ? <NotesSpace /> : null}
      </Page>
    </Document>
  );
}

const FRONT_AND_BACK_PAGES = 2;

/** pdfkit writes each page object uncompressed, so its dictionaries can be counted. */
function countPdfPages(pdf: Buffer) {
  return pdf.toString('latin1').match(/\/Type \/Page\b/gu)?.length ?? 0;
}

export async function buildStudyGuidePdf(
  props: Omit<StudyGuideDocumentProps, 'qrCodeDataUrl' | 'showNotes'>
) {
  const qrCodeDataUrl = await QRCode.toDataURL(props.talkUrl, {
    color: { dark: BLACK, light: '#ffffff' },
    margin: 0,
    width: 256,
  });

  const render = (showNotes: boolean) =>
    renderToBuffer(
      <StudyGuideDocument
        qrCodeDataUrl={qrCodeDataUrl}
        showNotes={showNotes}
        {...props}
      />
    );
  const withNotes = await render(true);
  const pages = countPdfPages(withNotes);

  if (pages <= FRONT_AND_BACK_PAGES) {
    return withNotes;
  }

  // Never print a page that only holds Notes.
  const withoutNotes = await render(false);

  return countPdfPages(withoutNotes) < pages ? withoutNotes : withNotes;
}
