// 零依赖,只支持 kits/schemas 用到的 JSON Schema 关键字。
export function validate(value, schema, path = '$') {
  if ('const' in schema) return value === schema.const ? [] : [`${path} 应为 ${JSON.stringify(schema.const)}`];
  if (schema.enum) return schema.enum.includes(value) ? [] : [`${path} 应为 ${schema.enum.join(' | ')} 之一`];
  const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
  if (schema.type && type !== schema.type) return [`${path} 类型应为 ${schema.type}`];
  const problems = [];
  if (type === 'string') {
    if (value.length < (schema.minLength ?? 0)) problems.push(`${path} 至少 ${schema.minLength} 个字符`);
    if (value.length > (schema.maxLength ?? Infinity)) problems.push(`${path} 最多 ${schema.maxLength} 个字符`);
    if (schema.pattern && !new RegExp(schema.pattern, 'u').test(value)) problems.push(`${path} 格式不符 ${schema.pattern}`);
  }
  if (type === 'array') {
    if (value.length < (schema.minItems ?? 0)) problems.push(`${path} 至少 ${schema.minItems} 项`);
    if (schema.items) value.forEach((item, index) => problems.push(...validate(item, schema.items, `${path}[${index}]`)));
  }
  if (type === 'object') {
    for (const key of schema.required ?? []) if (!Object.hasOwn(value, key)) problems.push(`${path}.${key} 缺失`);
    for (const [key, item] of Object.entries(value)) {
      if (schema.properties?.[key]) problems.push(...validate(item, schema.properties[key], `${path}.${key}`));
      else if (schema.additionalProperties === false) problems.push(`${path}.${key} 是未知字段`);
    }
  }
  return problems;
}
