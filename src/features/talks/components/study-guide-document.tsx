import type { StudyPart } from '@/features/talks/utils';
import type { ReactNode } from 'react';
import type { Components } from 'react-markdown';

import {
  Canvas,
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

// PDFs can't read theme tokens. Pure neutral grays; RED is `--primary` in src/assets/theme.css.
const BLACK = '#0a0a0a';
const GRAY = '#525252';
const RULE = '#d4d4d4';
const RED = '#c10007';

const FONT_SIZE = 10;
const LINE_GAP = 22;
const QUESTION_LINES = 3;
const MIN_NOTES_LINES = 6;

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
  about: { marginBottom: 4 },
  block: { marginTop: 4 },
  eyebrow: {
    color: RED,
    fontSize: 8,
    fontWeight: 600,
    letterSpacing: 1.2,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  header: {
    borderBottomColor: RULE,
    borderBottomWidth: 0.5,
    flexDirection: 'row',
    gap: 24,
    marginBottom: 14,
    paddingBottom: 14,
  },
  headerText: { flex: 1 },
  itemHeading: { fontWeight: 600, marginTop: 8 },
  listItem: { flexDirection: 'row', marginTop: 4 },
  listItemBody: { flex: 1 },
  listMarker: { color: GRAY, marginTop: 4, width: 14 },
  meta: { color: GRAY, marginTop: 2 },
  notes: { flexGrow: 1 },
  notesLines: { flexGrow: 1, minHeight: MIN_NOTES_LINES * LINE_GAP },
  page: {
    color: BLACK,
    fontFamily: 'Inter',
    fontSize: FONT_SIZE,
    lineHeight: 1.45,
    paddingHorizontal: 54,
    paddingVertical: 50,
  },
  qr: { height: 64, width: 64 },
  rule: { borderBottomColor: RULE, borderBottomWidth: 0.5, height: LINE_GAP },
  section: { marginTop: 14 },
  sectionHeading: {
    color: GRAY,
    fontSize: 8,
    fontWeight: 600,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  title: { fontSize: 20, fontWeight: 600, lineHeight: 1.2 },
});

function RuledLines({ count }: { count: number }) {
  return (
    <View>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={styles.rule} />
      ))}
    </View>
  );
}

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
  hr: () => <View style={[styles.rule, { height: 8, marginBottom: 8 }]} />,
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
        <RuledLines count={QUESTION_LINES} />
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

function NotesLines() {
  return (
    <View style={[styles.section, styles.notes]} wrap={false}>
      <Text style={styles.sectionHeading}>Notes</Text>
      <Canvas
        paint={(painter, width, height) => {
          painter.strokeColor(RULE).lineWidth(0.5);

          for (let y = LINE_GAP; y <= height; y += LINE_GAP) {
            painter.moveTo(0, y).lineTo(width, y);
          }

          painter.stroke();

          return null;
        }}
        style={styles.notesLines}
      />
    </View>
  );
}

interface StudyGuideDocumentProps {
  qrCodeDataUrl: string;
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
  speakerName,
  studyBody,
  summary,
  talkUrl,
  title,
}: StudyGuideDocumentProps) {
  const { back, front } = getStudyGuideSides(studyBody);

  return (
    <Document author={speakerName} title={`${title} study guide`}>
      <Page size="LETTER" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>Study guide</Text>
            <Text style={styles.title}>{title}</Text>
            {speakerName ? (
              <Text style={styles.meta}>{speakerName}</Text>
            ) : null}
            {scripture ? <Text style={styles.meta}>{scripture}</Text> : null}
          </View>
          <Link src={talkUrl}>
            <Image src={qrCodeDataUrl} style={styles.qr} />
          </Link>
        </View>
        {summary ? (
          <View style={styles.about}>
            <Text style={styles.sectionHeading}>About</Text>
            {summary
              .split(/\n+/u)
              .filter(Boolean)
              .map((paragraph) => (
                <Text key={paragraph} style={styles.block}>
                  {paragraph}
                </Text>
              ))}
          </View>
        ) : null}
        {front.map((part, index) => (
          <StudyGuidePart key={`${index}:${part.label}`} part={part} />
        ))}
      </Page>
      <Page size="LETTER" style={styles.page}>
        {back.map((part, index) => (
          <StudyGuidePart key={`${index}:${part.label}`} part={part} />
        ))}
        <NotesLines />
      </Page>
    </Document>
  );
}

export async function buildStudyGuidePdf(
  props: Omit<StudyGuideDocumentProps, 'qrCodeDataUrl'>
) {
  const qrCodeDataUrl = await QRCode.toDataURL(props.talkUrl, {
    color: { dark: BLACK, light: '#ffffff' },
    margin: 0,
    width: 256,
  });

  return await renderToBuffer(
    <StudyGuideDocument qrCodeDataUrl={qrCodeDataUrl} {...props} />
  );
}
