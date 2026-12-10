// No dependencies; supports only the JSON Schema keywords used in kits/schemas.
export function validate(value, schema, path = '$') {
  if ('const' in schema) return value === schema.const ? [] : [`${path} must be ${JSON.stringify(schema.const)}`];
  if (schema.enum) return schema.enum.includes(value) ? [] : [`${path} must be one of ${schema.enum.join(' | ')}`];
  const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
  if (schema.type && type !== schema.type) return [`${path} must be of type ${schema.type}`];
  const problems = [];
  if (type === 'string') {
    if (value.length < (schema.minLength ?? 0)) problems.push(`${path} needs at least ${schema.minLength} characters`);
    if (value.length > (schema.maxLength ?? Infinity)) problems.push(`${path} allows at most ${schema.maxLength} characters`);
    if (schema.pattern && !new RegExp(schema.pattern, 'u').test(value)) problems.push(`${path} does not match ${schema.pattern}`);
  }
  if (type === 'array') {
    if (value.length < (schema.minItems ?? 0)) problems.push(`${path} needs at least ${schema.minItems} items`);
    if (schema.items) value.forEach((item, index) => problems.push(...validate(item, schema.items, `${path}[${index}]`)));
  }
  if (type === 'object') {
    for (const key of schema.required ?? []) if (!Object.hasOwn(value, key)) problems.push(`${path}.${key} is missing`);
    for (const [key, item] of Object.entries(value)) {
      if (schema.properties?.[key]) problems.push(...validate(item, schema.properties[key], `${path}.${key}`));
      else if (schema.additionalProperties === false) problems.push(`${path}.${key} is an unknown field`);
    }
  }
  return problems;
}
