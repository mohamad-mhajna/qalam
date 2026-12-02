import { PenLine, RotateCcw, Shuffle } from 'lucide-react'
import type { Dispatch } from 'react'
import type { Action } from '../app/state'
import { INK_PRESETS } from '../engine/defaults'
import type { DocumentSettings, PaperStyle, RealismSettings } from '../engine/settings'
import type { Script } from '../engine/script'
import { fontsForScript } from '../fonts/catalog'
import { resolveFonts } from '../fonts/resolveFonts'
import { useHandwriting } from '../handwriting/store/useHandwriting'
import { useI18n } from '../i18n/context'
import { percent } from './format'
import { Icon } from './Icon'
import { Section, Segmented, Select, Slider, Toggle } from './ui'

interface Props {
  settings: DocumentSettings
  dispatch: Dispatch<Action>
  onOpenHandwriting: () => void
}

const randomSeed = () => Math.random().toString(36).slice(2, 8)

export function Controls({ settings, dispatch, onOpenHandwriting }: Props) {
  const { t } = useI18n()
  const { sets } = useHandwriting()
  const fontOptions = (script: Script) => [
    { group: t('myHandwriting'), options: sets.filter((s) => s.partialScripts.includes(script)).map((s) => ({ value: s.fontId, label: s.name })) },
    { group: t('bundledFonts'), options: fontsForScript(script).map((f) => ({ value: f.id, label: f.label })) },
  ]
  const { realism, paper, typography, ink } = settings
  const mm = (v: number) => `${v} ${t('mm')}`
  const setRealism = (patch: Partial<RealismSettings>) => dispatch({ type: 'setRealism', patch })
  const inkMode = ink.color === INK_PRESETS.blue ? 'blue' : ink.color === INK_PRESETS.black ? 'black' : 'custom'

  const realismSliders: Array<[keyof Omit<RealismSettings, 'seed'>, Parameters<typeof t>[0]]> = [
    ['rotation', 'rotation'],
    ['baselineWobble', 'baselineWobble'],
    ['sizeVariation', 'sizeVariation'],
    ['spacingVariation', 'spacingVariation'],
    ['shapeVariation', 'shapeVariation'],
    ['inkVariation', 'inkVariation'],
  ]

  return (
    <div className="controls">
      <Section title={t('sectionFonts')}>
        <Select
          label={t('fontLatin')}
          value={resolveFonts(typography.fonts).latin}
          options={fontOptions('latin')}
          onChange={(fontId) => dispatch({ type: 'setFont', script: 'latin', fontId })}
        />
        <Select
          label={t('fontHebrew')}
          value={resolveFonts(typography.fonts).hebrew}
          options={fontOptions('hebrew')}
          onChange={(fontId) => dispatch({ type: 'setFont', script: 'hebrew', fontId })}
        />
        <button type="button" className="btn hw-open" onClick={onOpenHandwriting}>
          <Icon as={PenLine} />
          {t('hwOpen')}
        </button>
        <Slider
          label={t('textSize')}
          value={typography.sizeRatio}
          min={0.5}
          max={1.2}
          step={0.01}
          format={percent}
          onChange={(sizeRatio) => dispatch({ type: 'setTypography', patch: { sizeRatio } })}
        />
      </Section>

      <Section title={t('sectionRealism')}>
        {realismSliders.map(([key, label]) => (
          <Slider
            key={key}
            label={t(label)}
            value={realism[key]}
            min={0}
            max={1}
            step={0.01}
            format={percent}
            onChange={(v) => setRealism({ [key]: v })}
          />
        ))}
        <div className="field">
          <label htmlFor="seed">{t('seed')}</label>
          <div className="seed-row">
            <input
              id="seed"
              type="text"
              dir="ltr"
              value={realism.seed}
              spellCheck={false}
              onChange={(e) => setRealism({ seed: e.target.value })}
            />
            <button type="button" className="btn" onClick={() => setRealism({ seed: randomSeed() })}>
              <Icon as={Shuffle} />
              {t('shuffle')}
            </button>
            <button type="button" className="btn ghost" onClick={() => dispatch({ type: 'resetRealism' })}>
              <Icon as={RotateCcw} />
              {t('resetRealism')}
            </button>
          </div>
          <small className="hint">{t('seedHint')}</small>
        </div>
      </Section>

      <Section title={t('sectionInk')}>
        <div className="ink-row">
          <Segmented
            label={t('sectionInk')}
            value={inkMode}
            options={[
              { value: 'blue', label: t('inkBlue') },
              { value: 'black', label: t('inkBlack') },
              { value: 'custom', label: t('inkCustom') },
            ]}
            onChange={(mode) => {
              if (mode === 'blue' || mode === 'black') dispatch({ type: 'setInk', color: INK_PRESETS[mode] })
              else if (inkMode !== 'custom') dispatch({ type: 'setInk', color: '#6b2a8c' })
            }}
          />
          <input
            type="color"
            aria-label={t('inkCustom')}
            value={ink.color}
            onChange={(e) => dispatch({ type: 'setInk', color: e.target.value })}
          />
        </div>
      </Section>

      <Section title={t('sectionPaper')}>
        <Segmented<PaperStyle>
          label={t('sectionPaper')}
          value={paper.style}
          options={[
            { value: 'lined', label: t('paperLined') },
            { value: 'grid', label: t('paperGrid') },
            { value: 'blank', label: t('paperBlank') },
          ]}
          onChange={(style) => dispatch({ type: 'setPaper', patch: { style } })}
        />
        <Slider
          label={t('lineSpacing')}
          value={paper.lineSpacingMm}
          min={6}
          max={14}
          step={0.5}
          format={mm}
          onChange={(lineSpacingMm) => dispatch({ type: 'setPaper', patch: { lineSpacingMm } })}
        />
        <div className="grid-2">
          <Slider
            label={t('marginTop')}
            value={paper.marginTopMm}
            min={5}
            max={50}
            step={1}
            format={mm}
            onChange={(marginTopMm) => dispatch({ type: 'setPaper', patch: { marginTopMm } })}
          />
          <Slider
            label={t('marginBottom')}
            value={paper.marginBottomMm}
            min={5}
            max={50}
            step={1}
            format={mm}
            onChange={(marginBottomMm) => dispatch({ type: 'setPaper', patch: { marginBottomMm } })}
          />
          <Slider
            label={t('marginStart')}
            value={paper.marginLeftMm}
            min={5}
            max={50}
            step={1}
            format={mm}
            onChange={(marginLeftMm) => dispatch({ type: 'setPaper', patch: { marginLeftMm } })}
          />
          <Slider
            label={t('marginEnd')}
            value={paper.marginRightMm}
            min={5}
            max={50}
            step={1}
            format={mm}
            onChange={(marginRightMm) => dispatch({ type: 'setPaper', patch: { marginRightMm } })}
          />
        </div>
        {paper.style === 'lined' && (
          <Toggle
            label={t('marginRule')}
            checked={paper.marginRule}
            onChange={(marginRule) => dispatch({ type: 'setPaper', patch: { marginRule } })}
          />
        )}
      </Section>
    </div>
  )
}
