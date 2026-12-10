import { set, useCurrentLocale, type FieldProps, type InputProps, type StringInputProps } from "sanity";
import { studioInterfaceText } from "./interface-locales";
import { offersLanguageChoice } from "./language-choice";
import { LanguageChoice } from "./language-choice-input";
import { isPathSegmentField } from "./path-segment";
import { PathSegmentField } from "./path-segment-input";

export function LocalizedField(props: FieldProps) {
  const { id } = useCurrentLocale();
  return props.renderDefault({
    ...props,
    title: studioInterfaceText(props.title, id),
    description: studioInterfaceText(props.description, id),
  });
}

/**
 * Translate option labels; accepted values and change handlers remain untouched. A string
 * `language` field becomes a choice of the configured authoring languages, and a page's
 * `slug` field gains "Generate from title".
 */
export function createLocalizedInput(authoringLanguages: readonly string[]) {
  return function LocalizedInput(props: InputProps) {
    const { id } = useCurrentLocale();
    if (offersLanguageChoice(props.path, props.schemaType, authoringLanguages)) {
      const input = props as StringInputProps;
      return (
        <LanguageChoice label={studioInterfaceText(input.schemaType.title, id) ?? input.schemaType.name}
          value={input.value} languages={authoringLanguages} interfaceLocale={id} readOnly={Boolean(input.readOnly)}
          onSelect={(language) => { input.onChange(set(language)); }}
          describedBy={input.elementProps["aria-describedby"]} inputId={input.elementProps.id}
          inputRef={input.elementProps.ref} onFocus={input.elementProps.onFocus} onBlur={input.elementProps.onBlur} />
      );
    }
    if (isPathSegmentField(props.path, props.schemaType)) {
      return <PathSegmentField input={props as StringInputProps} locale={id}>{translatedInput(props, id)}</PathSegmentField>;
    }
    return translatedInput(props, id);
  };
}

function translatedInput(props: InputProps, id: string) {
  if (!/^fi(?:-|$)/.test(id)) return props.renderDefault(props);
  const options = props.schemaType.options;
  const list = options && "list" in options && Array.isArray(options.list) ? options.list.map((option: unknown) => {
    if (typeof option !== "object" || option === null || !("title" in option) || typeof option.title !== "string") return option;
    return { ...option, title: studioInterfaceText(option.title, id) };
  }) : undefined;
  const type = props.schemaType;
  const titles = (members: readonly { title?: string }[]) => members.map((member) => ({
    ...member, title: studioInterfaceText(member.title, id),
  }));
  return props.renderDefault({ ...props, schemaType: {
    ...type,
    title: studioInterfaceText(type.title, id),
    description: studioInterfaceText(type.description, id),
    ...(list ? { options: { ...options, list } } : {}),
    ...("of" in type && Array.isArray(type.of) ? { of: titles(type.of) } : {}),
    ...("to" in type && Array.isArray(type.to) ? { to: titles(type.to) } : {}),
  } } as InputProps);
}
