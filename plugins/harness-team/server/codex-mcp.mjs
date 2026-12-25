#!/usr/bin/env node
var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ts/src/codex-plugin/server.ts
import path21 from "node:path";
import readline4 from "node:readline";
import { fileURLToPath } from "node:url";

// ts/src/domain/exceptions.ts
var AiTeamError = class extends Error {
  constructor(message) {
    super(message);
    this.name = new.target.name;
  }
};
var StorageError = class extends AiTeamError {
};
var InstanceLockError = class extends StorageError {
};
var ActiveRunConflictError = class extends StorageError {
};
var OptimisticLockError = class extends StorageError {
};
var RecordNotFoundError = class extends StorageError {
};
var GitPlaneError = class extends AiTeamError {
};
var GitCommandError = class extends GitPlaneError {
  exitCode;
  stderr;
  constructor(message, exitCode = 1, stderr = "") {
    super(message);
    this.exitCode = exitCode;
    this.stderr = stderr;
  }
};
var VerificationError = class extends AiTeamError {
};
var BusError = class extends AiTeamError {
};
var InvalidTransitionError = class extends BusError {
};
var UnauthorizedTokenError = class extends BusError {
};
var RateLimitError = class extends BusError {
};

// ts/node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/external.js
var external_exports = {};
__export(external_exports, {
  BRAND: () => BRAND,
  DIRTY: () => DIRTY,
  EMPTY_PATH: () => EMPTY_PATH,
  INVALID: () => INVALID,
  NEVER: () => NEVER,
  OK: () => OK,
  ParseStatus: () => ParseStatus,
  Schema: () => ZodType,
  ZodAny: () => ZodAny,
  ZodArray: () => ZodArray,
  ZodBigInt: () => ZodBigInt,
  ZodBoolean: () => ZodBoolean,
  ZodBranded: () => ZodBranded,
  ZodCatch: () => ZodCatch,
  ZodDate: () => ZodDate,
  ZodDefault: () => ZodDefault,
  ZodDiscriminatedUnion: () => ZodDiscriminatedUnion,
  ZodEffects: () => ZodEffects,
  ZodEnum: () => ZodEnum,
  ZodError: () => ZodError,
  ZodFirstPartyTypeKind: () => ZodFirstPartyTypeKind,
  ZodFunction: () => ZodFunction,
  ZodIntersection: () => ZodIntersection,
  ZodIssueCode: () => ZodIssueCode,
  ZodLazy: () => ZodLazy,
  ZodLiteral: () => ZodLiteral,
  ZodMap: () => ZodMap,
  ZodNaN: () => ZodNaN,
  ZodNativeEnum: () => ZodNativeEnum,
  ZodNever: () => ZodNever,
  ZodNull: () => ZodNull,
  ZodNullable: () => ZodNullable,
  ZodNumber: () => ZodNumber,
  ZodObject: () => ZodObject,
  ZodOptional: () => ZodOptional,
  ZodParsedType: () => ZodParsedType,
  ZodPipeline: () => ZodPipeline,
  ZodPromise: () => ZodPromise,
  ZodReadonly: () => ZodReadonly,
  ZodRecord: () => ZodRecord,
  ZodSchema: () => ZodType,
  ZodSet: () => ZodSet,
  ZodString: () => ZodString,
  ZodSymbol: () => ZodSymbol,
  ZodTransformer: () => ZodEffects,
  ZodTuple: () => ZodTuple,
  ZodType: () => ZodType,
  ZodUndefined: () => ZodUndefined,
  ZodUnion: () => ZodUnion,
  ZodUnknown: () => ZodUnknown,
  ZodVoid: () => ZodVoid,
  addIssueToContext: () => addIssueToContext,
  any: () => anyType,
  array: () => arrayType,
  bigint: () => bigIntType,
  boolean: () => booleanType,
  coerce: () => coerce,
  custom: () => custom,
  date: () => dateType,
  datetimeRegex: () => datetimeRegex,
  defaultErrorMap: () => en_default,
  discriminatedUnion: () => discriminatedUnionType,
  effect: () => effectsType,
  enum: () => enumType,
  function: () => functionType,
  getErrorMap: () => getErrorMap,
  getParsedType: () => getParsedType,
  instanceof: () => instanceOfType,
  intersection: () => intersectionType,
  isAborted: () => isAborted,
  isAsync: () => isAsync,
  isDirty: () => isDirty,
  isValid: () => isValid,
  late: () => late,
  lazy: () => lazyType,
  literal: () => literalType,
  makeIssue: () => makeIssue,
  map: () => mapType,
  nan: () => nanType,
  nativeEnum: () => nativeEnumType,
  never: () => neverType,
  null: () => nullType,
  nullable: () => nullableType,
  number: () => numberType,
  object: () => objectType,
  objectUtil: () => objectUtil,
  oboolean: () => oboolean,
  onumber: () => onumber,
  optional: () => optionalType,
  ostring: () => ostring,
  pipeline: () => pipelineType,
  preprocess: () => preprocessType,
  promise: () => promiseType,
  quotelessJson: () => quotelessJson,
  record: () => recordType,
  set: () => setType,
  setErrorMap: () => setErrorMap,
  strictObject: () => strictObjectType,
  string: () => stringType,
  symbol: () => symbolType,
  transformer: () => effectsType,
  tuple: () => tupleType,
  undefined: () => undefinedType,
  union: () => unionType,
  unknown: () => unknownType,
  util: () => util,
  void: () => voidType
});

// ts/node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/helpers/util.js
var util;
(function(util2) {
  util2.assertEqual = (_) => {
  };
  function assertIs(_arg) {
  }
  util2.assertIs = assertIs;
  function assertNever(_x) {
    throw new Error();
  }
  util2.assertNever = assertNever;
  util2.arrayToEnum = (items) => {
    const obj = {};
    for (const item of items) {
      obj[item] = item;
    }
    return obj;
  };
  util2.getValidEnumValues = (obj) => {
    const validKeys = util2.objectKeys(obj).filter((k) => typeof obj[obj[k]] !== "number");
    const filtered = {};
    for (const k of validKeys) {
      filtered[k] = obj[k];
    }
    return util2.objectValues(filtered);
  };
  util2.objectValues = (obj) => {
    return util2.objectKeys(obj).map(function(e) {
      return obj[e];
    });
  };
  util2.objectKeys = typeof Object.keys === "function" ? (obj) => Object.keys(obj) : (object) => {
    const keys = [];
    for (const key in object) {
      if (Object.prototype.hasOwnProperty.call(object, key)) {
        keys.push(key);
      }
    }
    return keys;
  };
  util2.find = (arr, checker) => {
    for (const item of arr) {
      if (checker(item))
        return item;
    }
    return void 0;
  };
  util2.isInteger = typeof Number.isInteger === "function" ? (val) => Number.isInteger(val) : (val) => typeof val === "number" && Number.isFinite(val) && Math.floor(val) === val;
  function joinValues(array, separator = " | ") {
    return array.map((val) => typeof val === "string" ? `'${val}'` : val).join(separator);
  }
  util2.joinValues = joinValues;
  util2.jsonStringifyReplacer = (_, value) => {
    if (typeof value === "bigint") {
      return value.toString();
    }
    return value;
  };
})(util || (util = {}));
var objectUtil;
(function(objectUtil2) {
  objectUtil2.mergeShapes = (first, second) => {
    return {
      ...first,
      ...second
      // second overwrites first
    };
  };
})(objectUtil || (objectUtil = {}));
var ZodParsedType = util.arrayToEnum([
  "string",
  "nan",
  "number",
  "integer",
  "float",
  "boolean",
  "date",
  "bigint",
  "symbol",
  "function",
  "undefined",
  "null",
  "array",
  "object",
  "unknown",
  "promise",
  "void",
  "never",
  "map",
  "set"
]);
var getParsedType = (data) => {
  const t = typeof data;
  switch (t) {
    case "undefined":
      return ZodParsedType.undefined;
    case "string":
      return ZodParsedType.string;
    case "number":
      return Number.isNaN(data) ? ZodParsedType.nan : ZodParsedType.number;
    case "boolean":
      return ZodParsedType.boolean;
    case "function":
      return ZodParsedType.function;
    case "bigint":
      return ZodParsedType.bigint;
    case "symbol":
      return ZodParsedType.symbol;
    case "object":
      if (Array.isArray(data)) {
        return ZodParsedType.array;
      }
      if (data === null) {
        return ZodParsedType.null;
      }
      if (data.then && typeof data.then === "function" && data.catch && typeof data.catch === "function") {
        return ZodParsedType.promise;
      }
      if (typeof Map !== "undefined" && data instanceof Map) {
        return ZodParsedType.map;
      }
      if (typeof Set !== "undefined" && data instanceof Set) {
        return ZodParsedType.set;
      }
      if (typeof Date !== "undefined" && data instanceof Date) {
        return ZodParsedType.date;
      }
      return ZodParsedType.object;
    default:
      return ZodParsedType.unknown;
  }
};

// ts/node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/ZodError.js
var ZodIssueCode = util.arrayToEnum([
  "invalid_type",
  "invalid_literal",
  "custom",
  "invalid_union",
  "invalid_union_discriminator",
  "invalid_enum_value",
  "unrecognized_keys",
  "invalid_arguments",
  "invalid_return_type",
  "invalid_date",
  "invalid_string",
  "too_small",
  "too_big",
  "invalid_intersection_types",
  "not_multiple_of",
  "not_finite"
]);
var quotelessJson = (obj) => {
  const json = JSON.stringify(obj, null, 2);
  return json.replace(/"([^"]+)":/g, "$1:");
};
var ZodError = class _ZodError extends Error {
  get errors() {
    return this.issues;
  }
  constructor(issues) {
    super();
    this.issues = [];
    this.addIssue = (sub) => {
      this.issues = [...this.issues, sub];
    };
    this.addIssues = (subs = []) => {
      this.issues = [...this.issues, ...subs];
    };
    const actualProto = new.target.prototype;
    if (Object.setPrototypeOf) {
      Object.setPrototypeOf(this, actualProto);
    } else {
      this.__proto__ = actualProto;
    }
    this.name = "ZodError";
    this.issues = issues;
  }
  format(_mapper) {
    const mapper = _mapper || function(issue) {
      return issue.message;
    };
    const fieldErrors = { _errors: [] };
    const processError = (error) => {
      for (const issue of error.issues) {
        if (issue.code === "invalid_union") {
          issue.unionErrors.map(processError);
        } else if (issue.code === "invalid_return_type") {
          processError(issue.returnTypeError);
        } else if (issue.code === "invalid_arguments") {
          processError(issue.argumentsError);
        } else if (issue.path.length === 0) {
          fieldErrors._errors.push(mapper(issue));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < issue.path.length) {
            const el = issue.path[i];
            const terminal = i === issue.path.length - 1;
            if (!terminal) {
              curr[el] = curr[el] || { _errors: [] };
            } else {
              curr[el] = curr[el] || { _errors: [] };
              curr[el]._errors.push(mapper(issue));
            }
            curr = curr[el];
            i++;
          }
        }
      }
    };
    processError(this);
    return fieldErrors;
  }
  static assert(value) {
    if (!(value instanceof _ZodError)) {
      throw new Error(`Not a ZodError: ${value}`);
    }
  }
  toString() {
    return this.message;
  }
  get message() {
    return JSON.stringify(this.issues, util.jsonStringifyReplacer, 2);
  }
  get isEmpty() {
    return this.issues.length === 0;
  }
  flatten(mapper = (issue) => issue.message) {
    const fieldErrors = {};
    const formErrors = [];
    for (const sub of this.issues) {
      if (sub.path.length > 0) {
        const firstEl = sub.path[0];
        fieldErrors[firstEl] = fieldErrors[firstEl] || [];
        fieldErrors[firstEl].push(mapper(sub));
      } else {
        formErrors.push(mapper(sub));
      }
    }
    return { formErrors, fieldErrors };
  }
  get formErrors() {
    return this.flatten();
  }
};
ZodError.create = (issues) => {
  const error = new ZodError(issues);
  return error;
};

// ts/node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/locales/en.js
var errorMap = (issue, _ctx) => {
  let message;
  switch (issue.code) {
    case ZodIssueCode.invalid_type:
      if (issue.received === ZodParsedType.undefined) {
        message = "Required";
      } else {
        message = `Expected ${issue.expected}, received ${issue.received}`;
      }
      break;
    case ZodIssueCode.invalid_literal:
      message = `Invalid literal value, expected ${JSON.stringify(issue.expected, util.jsonStringifyReplacer)}`;
      break;
    case ZodIssueCode.unrecognized_keys:
      message = `Unrecognized key(s) in object: ${util.joinValues(issue.keys, ", ")}`;
      break;
    case ZodIssueCode.invalid_union:
      message = `Invalid input`;
      break;
    case ZodIssueCode.invalid_union_discriminator:
      message = `Invalid discriminator value. Expected ${util.joinValues(issue.options)}`;
      break;
    case ZodIssueCode.invalid_enum_value:
      message = `Invalid enum value. Expected ${util.joinValues(issue.options)}, received '${issue.received}'`;
      break;
    case ZodIssueCode.invalid_arguments:
      message = `Invalid function arguments`;
      break;
    case ZodIssueCode.invalid_return_type:
      message = `Invalid function return type`;
      break;
    case ZodIssueCode.invalid_date:
      message = `Invalid date`;
      break;
    case ZodIssueCode.invalid_string:
      if (typeof issue.validation === "object") {
        if ("includes" in issue.validation) {
          message = `Invalid input: must include "${issue.validation.includes}"`;
          if (typeof issue.validation.position === "number") {
            message = `${message} at one or more positions greater than or equal to ${issue.validation.position}`;
          }
        } else if ("startsWith" in issue.validation) {
          message = `Invalid input: must start with "${issue.validation.startsWith}"`;
        } else if ("endsWith" in issue.validation) {
          message = `Invalid input: must end with "${issue.validation.endsWith}"`;
        } else {
          util.assertNever(issue.validation);
        }
      } else if (issue.validation !== "regex") {
        message = `Invalid ${issue.validation}`;
      } else {
        message = "Invalid";
      }
      break;
    case ZodIssueCode.too_small:
      if (issue.type === "array")
        message = `Array must contain ${issue.exact ? "exactly" : issue.inclusive ? `at least` : `more than`} ${issue.minimum} element(s)`;
      else if (issue.type === "string")
        message = `String must contain ${issue.exact ? "exactly" : issue.inclusive ? `at least` : `over`} ${issue.minimum} character(s)`;
      else if (issue.type === "number")
        message = `Number must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${issue.minimum}`;
      else if (issue.type === "bigint")
        message = `Number must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${issue.minimum}`;
      else if (issue.type === "date")
        message = `Date must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${new Date(Number(issue.minimum))}`;
      else
        message = "Invalid input";
      break;
    case ZodIssueCode.too_big:
      if (issue.type === "array")
        message = `Array must contain ${issue.exact ? `exactly` : issue.inclusive ? `at most` : `less than`} ${issue.maximum} element(s)`;
      else if (issue.type === "string")
        message = `String must contain ${issue.exact ? `exactly` : issue.inclusive ? `at most` : `under`} ${issue.maximum} character(s)`;
      else if (issue.type === "number")
        message = `Number must be ${issue.exact ? `exactly` : issue.inclusive ? `less than or equal to` : `less than`} ${issue.maximum}`;
      else if (issue.type === "bigint")
        message = `BigInt must be ${issue.exact ? `exactly` : issue.inclusive ? `less than or equal to` : `less than`} ${issue.maximum}`;
      else if (issue.type === "date")
        message = `Date must be ${issue.exact ? `exactly` : issue.inclusive ? `smaller than or equal to` : `smaller than`} ${new Date(Number(issue.maximum))}`;
      else
        message = "Invalid input";
      break;
    case ZodIssueCode.custom:
      message = `Invalid input`;
      break;
    case ZodIssueCode.invalid_intersection_types:
      message = `Intersection results could not be merged`;
      break;
    case ZodIssueCode.not_multiple_of:
      message = `Number must be a multiple of ${issue.multipleOf}`;
      break;
    case ZodIssueCode.not_finite:
      message = "Number must be finite";
      break;
    default:
      message = _ctx.defaultError;
      util.assertNever(issue);
  }
  return { message };
};
var en_default = errorMap;

// ts/node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/errors.js
var overrideErrorMap = en_default;
function setErrorMap(map) {
  overrideErrorMap = map;
}
function getErrorMap() {
  return overrideErrorMap;
}

// ts/node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/helpers/parseUtil.js
var makeIssue = (params) => {
  const { data, path: path22, errorMaps, issueData } = params;
  const fullPath = [...path22, ...issueData.path || []];
  const fullIssue = {
    ...issueData,
    path: fullPath
  };
  if (issueData.message !== void 0) {
    return {
      ...issueData,
      path: fullPath,
      message: issueData.message
    };
  }
  let errorMessage = "";
  const maps = errorMaps.filter((m) => !!m).slice().reverse();
  for (const map of maps) {
    errorMessage = map(fullIssue, { data, defaultError: errorMessage }).message;
  }
  return {
    ...issueData,
    path: fullPath,
    message: errorMessage
  };
};
var EMPTY_PATH = [];
function addIssueToContext(ctx, issueData) {
  const overrideMap = getErrorMap();
  const issue = makeIssue({
    issueData,
    data: ctx.data,
    path: ctx.path,
    errorMaps: [
      ctx.common.contextualErrorMap,
      // contextual error map is first priority
      ctx.schemaErrorMap,
      // then schema-bound map if available
      overrideMap,
      // then global override map
      overrideMap === en_default ? void 0 : en_default
      // then global default map
    ].filter((x) => !!x)
  });
  ctx.common.issues.push(issue);
}
var ParseStatus = class _ParseStatus {
  constructor() {
    this.value = "valid";
  }
  dirty() {
    if (this.value === "valid")
      this.value = "dirty";
  }
  abort() {
    if (this.value !== "aborted")
      this.value = "aborted";
  }
  static mergeArray(status, results) {
    const arrayValue = [];
    for (const s of results) {
      if (s.status === "aborted")
        return INVALID;
      if (s.status === "dirty")
        status.dirty();
      arrayValue.push(s.value);
    }
    return { status: status.value, value: arrayValue };
  }
  static async mergeObjectAsync(status, pairs) {
    const syncPairs = [];
    for (const pair of pairs) {
      const key = await pair.key;
      const value = await pair.value;
      syncPairs.push({
        key,
        value
      });
    }
    return _ParseStatus.mergeObjectSync(status, syncPairs);
  }
  static mergeObjectSync(status, pairs) {
    const finalObject = {};
    for (const pair of pairs) {
      const { key, value } = pair;
      if (key.status === "aborted")
        return INVALID;
      if (value.status === "aborted")
        return INVALID;
      if (key.status === "dirty")
        status.dirty();
      if (value.status === "dirty")
        status.dirty();
      if (key.value !== "__proto__" && (typeof value.value !== "undefined" || pair.alwaysSet)) {
        finalObject[key.value] = value.value;
      }
    }
    return { status: status.value, value: finalObject };
  }
};
var INVALID = Object.freeze({
  status: "aborted"
});
var DIRTY = (value) => ({ status: "dirty", value });
var OK = (value) => ({ status: "valid", value });
var isAborted = (x) => x.status === "aborted";
var isDirty = (x) => x.status === "dirty";
var isValid = (x) => x.status === "valid";
var isAsync = (x) => typeof Promise !== "undefined" && x instanceof Promise;

// ts/node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/helpers/errorUtil.js
var errorUtil;
(function(errorUtil2) {
  errorUtil2.errToObj = (message) => typeof message === "string" ? { message } : message || {};
  errorUtil2.toString = (message) => typeof message === "string" ? message : message?.message;
})(errorUtil || (errorUtil = {}));

// ts/node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/types.js
var ParseInputLazyPath = class {
  constructor(parent, value, path22, key) {
    this._cachedPath = [];
    this.parent = parent;
    this.data = value;
    this._path = path22;
    this._key = key;
  }
  get path() {
    if (!this._cachedPath.length) {
      if (Array.isArray(this._key)) {
        this._cachedPath.push(...this._path, ...this._key);
      } else {
        this._cachedPath.push(...this._path, this._key);
      }
    }
    return this._cachedPath;
  }
};
var handleResult = (ctx, result) => {
  if (isValid(result)) {
    return { success: true, data: result.value };
  } else {
    if (!ctx.common.issues.length) {
      throw new Error("Validation failed but no issues detected.");
    }
    return {
      success: false,
      get error() {
        if (this._error)
          return this._error;
        const error = new ZodError(ctx.common.issues);
        this._error = error;
        return this._error;
      }
    };
  }
};
function processCreateParams(params) {
  if (!params)
    return {};
  const { errorMap: errorMap2, invalid_type_error, required_error, description } = params;
  if (errorMap2 && (invalid_type_error || required_error)) {
    throw new Error(`Can't use "invalid_type_error" or "required_error" in conjunction with custom error map.`);
  }
  if (errorMap2)
    return { errorMap: errorMap2, description };
  const customMap = (iss, ctx) => {
    const { message } = params;
    if (iss.code === "invalid_enum_value") {
      return { message: message ?? ctx.defaultError };
    }
    if (typeof ctx.data === "undefined") {
      return { message: message ?? required_error ?? ctx.defaultError };
    }
    if (iss.code !== "invalid_type")
      return { message: ctx.defaultError };
    return { message: message ?? invalid_type_error ?? ctx.defaultError };
  };
  return { errorMap: customMap, description };
}
var ZodType = class {
  get description() {
    return this._def.description;
  }
  _getType(input) {
    return getParsedType(input.data);
  }
  _getOrReturnCtx(input, ctx) {
    return ctx || {
      common: input.parent.common,
      data: input.data,
      parsedType: getParsedType(input.data),
      schemaErrorMap: this._def.errorMap,
      path: input.path,
      parent: input.parent
    };
  }
  _processInputParams(input) {
    return {
      status: new ParseStatus(),
      ctx: {
        common: input.parent.common,
        data: input.data,
        parsedType: getParsedType(input.data),
        schemaErrorMap: this._def.errorMap,
        path: input.path,
        parent: input.parent
      }
    };
  }
  _parseSync(input) {
    const result = this._parse(input);
    if (isAsync(result)) {
      throw new Error("Synchronous parse encountered promise.");
    }
    return result;
  }
  _parseAsync(input) {
    const result = this._parse(input);
    return Promise.resolve(result);
  }
  parse(data, params) {
    const result = this.safeParse(data, params);
    if (result.success)
      return result.data;
    throw result.error;
  }
  safeParse(data, params) {
    const ctx = {
      common: {
        issues: [],
        async: params?.async ?? false,
        contextualErrorMap: params?.errorMap
      },
      path: params?.path || [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    const result = this._parseSync({ data, path: ctx.path, parent: ctx });
    return handleResult(ctx, result);
  }
  "~validate"(data) {
    const ctx = {
      common: {
        issues: [],
        async: !!this["~standard"].async
      },
      path: [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    if (!this["~standard"].async) {
      try {
        const result = this._parseSync({ data, path: [], parent: ctx });
        return isValid(result) ? {
          value: result.value
        } : {
          issues: ctx.common.issues
        };
      } catch (err) {
        if (err?.message?.toLowerCase()?.includes("encountered")) {
          this["~standard"].async = true;
        }
        ctx.common = {
          issues: [],
          async: true
        };
      }
    }
    return this._parseAsync({ data, path: [], parent: ctx }).then((result) => isValid(result) ? {
      value: result.value
    } : {
      issues: ctx.common.issues
    });
  }
  async parseAsync(data, params) {
    const result = await this.safeParseAsync(data, params);
    if (result.success)
      return result.data;
    throw result.error;
  }
  async safeParseAsync(data, params) {
    const ctx = {
      common: {
        issues: [],
        contextualErrorMap: params?.errorMap,
        async: true
      },
      path: params?.path || [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    const maybeAsyncResult = this._parse({ data, path: ctx.path, parent: ctx });
    const result = await (isAsync(maybeAsyncResult) ? maybeAsyncResult : Promise.resolve(maybeAsyncResult));
    return handleResult(ctx, result);
  }
  refine(check, message) {
    const getIssueProperties = (val) => {
      if (typeof message === "string" || typeof message === "undefined") {
        return { message };
      } else if (typeof message === "function") {
        return message(val);
      } else {
        return message;
      }
    };
    return this._refinement((val, ctx) => {
      const result = check(val);
      const setError = () => ctx.addIssue({
        code: ZodIssueCode.custom,
        ...getIssueProperties(val)
      });
      if (typeof Promise !== "undefined" && result instanceof Promise) {
        return result.then((data) => {
          if (!data) {
            setError();
            return false;
          } else {
            return true;
          }
        });
      }
      if (!result) {
        setError();
        return false;
      } else {
        return true;
      }
    });
  }
  refinement(check, refinementData) {
    return this._refinement((val, ctx) => {
      if (!check(val)) {
        ctx.addIssue(typeof refinementData === "function" ? refinementData(val, ctx) : refinementData);
        return false;
      } else {
        return true;
      }
    });
  }
  _refinement(refinement) {
    return new ZodEffects({
      schema: this,
      typeName: ZodFirstPartyTypeKind.ZodEffects,
      effect: { type: "refinement", refinement }
    });
  }
  superRefine(refinement) {
    return this._refinement(refinement);
  }
  constructor(def) {
    this.spa = this.safeParseAsync;
    this._def = def;
    this.parse = this.parse.bind(this);
    this.safeParse = this.safeParse.bind(this);
    this.parseAsync = this.parseAsync.bind(this);
    this.safeParseAsync = this.safeParseAsync.bind(this);
    this.spa = this.spa.bind(this);
    this.refine = this.refine.bind(this);
    this.refinement = this.refinement.bind(this);
    this.superRefine = this.superRefine.bind(this);
    this.optional = this.optional.bind(this);
    this.nullable = this.nullable.bind(this);
    this.nullish = this.nullish.bind(this);
    this.array = this.array.bind(this);
    this.promise = this.promise.bind(this);
    this.or = this.or.bind(this);
    this.and = this.and.bind(this);
    this.transform = this.transform.bind(this);
    this.brand = this.brand.bind(this);
    this.default = this.default.bind(this);
    this.catch = this.catch.bind(this);
    this.describe = this.describe.bind(this);
    this.pipe = this.pipe.bind(this);
    this.readonly = this.readonly.bind(this);
    this.isNullable = this.isNullable.bind(this);
    this.isOptional = this.isOptional.bind(this);
    this["~standard"] = {
      version: 1,
      vendor: "zod",
      validate: (data) => this["~validate"](data)
    };
  }
  optional() {
    return ZodOptional.create(this, this._def);
  }
  nullable() {
    return ZodNullable.create(this, this._def);
  }
  nullish() {
    return this.nullable().optional();
  }
  array() {
    return ZodArray.create(this);
  }
  promise() {
    return ZodPromise.create(this, this._def);
  }
  or(option) {
    return ZodUnion.create([this, option], this._def);
  }
  and(incoming) {
    return ZodIntersection.create(this, incoming, this._def);
  }
  transform(transform) {
    return new ZodEffects({
      ...processCreateParams(this._def),
      schema: this,
      typeName: ZodFirstPartyTypeKind.ZodEffects,
      effect: { type: "transform", transform }
    });
  }
  default(def) {
    const defaultValueFunc = typeof def === "function" ? def : () => def;
    return new ZodDefault({
      ...processCreateParams(this._def),
      innerType: this,
      defaultValue: defaultValueFunc,
      typeName: ZodFirstPartyTypeKind.ZodDefault
    });
  }
  brand() {
    return new ZodBranded({
      typeName: ZodFirstPartyTypeKind.ZodBranded,
      type: this,
      ...processCreateParams(this._def)
    });
  }
  catch(def) {
    const catchValueFunc = typeof def === "function" ? def : () => def;
    return new ZodCatch({
      ...processCreateParams(this._def),
      innerType: this,
      catchValue: catchValueFunc,
      typeName: ZodFirstPartyTypeKind.ZodCatch
    });
  }
  describe(description) {
    const This = this.constructor;
    return new This({
      ...this._def,
      description
    });
  }
  pipe(target) {
    return ZodPipeline.create(this, target);
  }
  readonly() {
    return ZodReadonly.create(this);
  }
  isOptional() {
    return this.safeParse(void 0).success;
  }
  isNullable() {
    return this.safeParse(null).success;
  }
};
var cuidRegex = /^c[^\s-]{8,}$/i;
var cuid2Regex = /^[0-9a-z]+$/;
var ulidRegex = /^[0-9A-HJKMNP-TV-Z]{26}$/i;
var uuidRegex = /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/i;
var nanoidRegex = /^[a-z0-9_-]{21}$/i;
var jwtRegex = /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/;
var durationRegex = /^[-+]?P(?!$)(?:(?:[-+]?\d+Y)|(?:[-+]?\d+[.,]\d+Y$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:(?:[-+]?\d+W)|(?:[-+]?\d+[.,]\d+W$))?(?:(?:[-+]?\d+D)|(?:[-+]?\d+[.,]\d+D$))?(?:T(?=[\d+-])(?:(?:[-+]?\d+H)|(?:[-+]?\d+[.,]\d+H$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:[-+]?\d+(?:[.,]\d+)?S)?)??$/;
var emailRegex = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-\.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9\-]*\.)+[A-Z]{2,}$/i;
var _emojiRegex = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
var emojiRegex;
var ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv4CidrRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/(3[0-2]|[12]?[0-9])$/;
var ipv6Regex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))$/;
var ipv6CidrRegex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64Regex = /^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$/;
var base64urlRegex = /^([0-9a-zA-Z-_]{4})*(([0-9a-zA-Z-_]{2}(==)?)|([0-9a-zA-Z-_]{3}(=)?))?$/;
var dateRegexSource = `((\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-((0[13578]|1[02])-(0[1-9]|[12]\\d|3[01])|(0[469]|11)-(0[1-9]|[12]\\d|30)|(02)-(0[1-9]|1\\d|2[0-8])))`;
var dateRegex = new RegExp(`^${dateRegexSource}$`);
function timeRegexSource(args) {
  let secondsRegexSource = `[0-5]\\d`;
  if (args.precision) {
    secondsRegexSource = `${secondsRegexSource}\\.\\d{${args.precision}}`;
  } else if (args.precision == null) {
    secondsRegexSource = `${secondsRegexSource}(\\.\\d+)?`;
  }
  const secondsQuantifier = args.precision ? "+" : "?";
  return `([01]\\d|2[0-3]):[0-5]\\d(:${secondsRegexSource})${secondsQuantifier}`;
}
function timeRegex(args) {
  return new RegExp(`^${timeRegexSource(args)}$`);
}
function datetimeRegex(args) {
  let regex = `${dateRegexSource}T${timeRegexSource(args)}`;
  const opts = [];
  opts.push(args.local ? `Z?` : `Z`);
  if (args.offset)
    opts.push(`([+-]\\d{2}:?\\d{2})`);
  regex = `${regex}(${opts.join("|")})`;
  return new RegExp(`^${regex}$`);
}
function isValidIP(ip, version) {
  if ((version === "v4" || !version) && ipv4Regex.test(ip)) {
    return true;
  }
  if ((version === "v6" || !version) && ipv6Regex.test(ip)) {
    return true;
  }
  return false;
}
function isValidJWT(jwt, alg) {
  if (!jwtRegex.test(jwt))
    return false;
  try {
    const [header] = jwt.split(".");
    if (!header)
      return false;
    const base64 = header.replace(/-/g, "+").replace(/_/g, "/").padEnd(header.length + (4 - header.length % 4) % 4, "=");
    const decoded = JSON.parse(atob(base64));
    if (typeof decoded !== "object" || decoded === null)
      return false;
    if ("typ" in decoded && decoded?.typ !== "JWT")
      return false;
    if (!decoded.alg)
      return false;
    if (alg && decoded.alg !== alg)
      return false;
    return true;
  } catch {
    return false;
  }
}
function isValidCidr(ip, version) {
  if ((version === "v4" || !version) && ipv4CidrRegex.test(ip)) {
    return true;
  }
  if ((version === "v6" || !version) && ipv6CidrRegex.test(ip)) {
    return true;
  }
  return false;
}
var ZodString = class _ZodString extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = String(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.string) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.string,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    const status = new ParseStatus();
    let ctx = void 0;
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        if (input.data.length < check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            minimum: check.value,
            type: "string",
            inclusive: true,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        if (input.data.length > check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            maximum: check.value,
            type: "string",
            inclusive: true,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "length") {
        const tooBig = input.data.length > check.value;
        const tooSmall = input.data.length < check.value;
        if (tooBig || tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          if (tooBig) {
            addIssueToContext(ctx, {
              code: ZodIssueCode.too_big,
              maximum: check.value,
              type: "string",
              inclusive: true,
              exact: true,
              message: check.message
            });
          } else if (tooSmall) {
            addIssueToContext(ctx, {
              code: ZodIssueCode.too_small,
              minimum: check.value,
              type: "string",
              inclusive: true,
              exact: true,
              message: check.message
            });
          }
          status.dirty();
        }
      } else if (check.kind === "email") {
        if (!emailRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "email",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "emoji") {
        if (!emojiRegex) {
          emojiRegex = new RegExp(_emojiRegex, "u");
        }
        if (!emojiRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "emoji",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "uuid") {
        if (!uuidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "uuid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "nanoid") {
        if (!nanoidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "nanoid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cuid") {
        if (!cuidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cuid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cuid2") {
        if (!cuid2Regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cuid2",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "ulid") {
        if (!ulidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "ulid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "url") {
        try {
          new URL(input.data);
        } catch {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "url",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "regex") {
        check.regex.lastIndex = 0;
        const testResult = check.regex.test(input.data);
        if (!testResult) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "regex",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "trim") {
        input.data = input.data.trim();
      } else if (check.kind === "includes") {
        if (!input.data.includes(check.value, check.position)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { includes: check.value, position: check.position },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "toLowerCase") {
        input.data = input.data.toLowerCase();
      } else if (check.kind === "toUpperCase") {
        input.data = input.data.toUpperCase();
      } else if (check.kind === "startsWith") {
        if (!input.data.startsWith(check.value)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { startsWith: check.value },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "endsWith") {
        if (!input.data.endsWith(check.value)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { endsWith: check.value },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "datetime") {
        const regex = datetimeRegex(check);
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "datetime",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "date") {
        const regex = dateRegex;
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "date",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "time") {
        const regex = timeRegex(check);
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "time",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "duration") {
        if (!durationRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "duration",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "ip") {
        if (!isValidIP(input.data, check.version)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "ip",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "jwt") {
        if (!isValidJWT(input.data, check.alg)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "jwt",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cidr") {
        if (!isValidCidr(input.data, check.version)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cidr",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "base64") {
        if (!base64Regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "base64",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "base64url") {
        if (!base64urlRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "base64url",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  _regex(regex, validation, message) {
    return this.refinement((data) => regex.test(data), {
      validation,
      code: ZodIssueCode.invalid_string,
      ...errorUtil.errToObj(message)
    });
  }
  _addCheck(check) {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  email(message) {
    return this._addCheck({ kind: "email", ...errorUtil.errToObj(message) });
  }
  url(message) {
    return this._addCheck({ kind: "url", ...errorUtil.errToObj(message) });
  }
  emoji(message) {
    return this._addCheck({ kind: "emoji", ...errorUtil.errToObj(message) });
  }
  uuid(message) {
    return this._addCheck({ kind: "uuid", ...errorUtil.errToObj(message) });
  }
  nanoid(message) {
    return this._addCheck({ kind: "nanoid", ...errorUtil.errToObj(message) });
  }
  cuid(message) {
    return this._addCheck({ kind: "cuid", ...errorUtil.errToObj(message) });
  }
  cuid2(message) {
    return this._addCheck({ kind: "cuid2", ...errorUtil.errToObj(message) });
  }
  ulid(message) {
    return this._addCheck({ kind: "ulid", ...errorUtil.errToObj(message) });
  }
  base64(message) {
    return this._addCheck({ kind: "base64", ...errorUtil.errToObj(message) });
  }
  base64url(message) {
    return this._addCheck({
      kind: "base64url",
      ...errorUtil.errToObj(message)
    });
  }
  jwt(options) {
    return this._addCheck({ kind: "jwt", ...errorUtil.errToObj(options) });
  }
  ip(options) {
    return this._addCheck({ kind: "ip", ...errorUtil.errToObj(options) });
  }
  cidr(options) {
    return this._addCheck({ kind: "cidr", ...errorUtil.errToObj(options) });
  }
  datetime(options) {
    if (typeof options === "string") {
      return this._addCheck({
        kind: "datetime",
        precision: null,
        offset: false,
        local: false,
        message: options
      });
    }
    return this._addCheck({
      kind: "datetime",
      precision: typeof options?.precision === "undefined" ? null : options?.precision,
      offset: options?.offset ?? false,
      local: options?.local ?? false,
      ...errorUtil.errToObj(options?.message)
    });
  }
  date(message) {
    return this._addCheck({ kind: "date", message });
  }
  time(options) {
    if (typeof options === "string") {
      return this._addCheck({
        kind: "time",
        precision: null,
        message: options
      });
    }
    return this._addCheck({
      kind: "time",
      precision: typeof options?.precision === "undefined" ? null : options?.precision,
      ...errorUtil.errToObj(options?.message)
    });
  }
  duration(message) {
    return this._addCheck({ kind: "duration", ...errorUtil.errToObj(message) });
  }
  regex(regex, message) {
    return this._addCheck({
      kind: "regex",
      regex,
      ...errorUtil.errToObj(message)
    });
  }
  includes(value, options) {
    return this._addCheck({
      kind: "includes",
      value,
      position: options?.position,
      ...errorUtil.errToObj(options?.message)
    });
  }
  startsWith(value, message) {
    return this._addCheck({
      kind: "startsWith",
      value,
      ...errorUtil.errToObj(message)
    });
  }
  endsWith(value, message) {
    return this._addCheck({
      kind: "endsWith",
      value,
      ...errorUtil.errToObj(message)
    });
  }
  min(minLength, message) {
    return this._addCheck({
      kind: "min",
      value: minLength,
      ...errorUtil.errToObj(message)
    });
  }
  max(maxLength, message) {
    return this._addCheck({
      kind: "max",
      value: maxLength,
      ...errorUtil.errToObj(message)
    });
  }
  length(len, message) {
    return this._addCheck({
      kind: "length",
      value: len,
      ...errorUtil.errToObj(message)
    });
  }
  /**
   * Equivalent to `.min(1)`
   */
  nonempty(message) {
    return this.min(1, errorUtil.errToObj(message));
  }
  trim() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "trim" }]
    });
  }
  toLowerCase() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "toLowerCase" }]
    });
  }
  toUpperCase() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "toUpperCase" }]
    });
  }
  get isDatetime() {
    return !!this._def.checks.find((ch) => ch.kind === "datetime");
  }
  get isDate() {
    return !!this._def.checks.find((ch) => ch.kind === "date");
  }
  get isTime() {
    return !!this._def.checks.find((ch) => ch.kind === "time");
  }
  get isDuration() {
    return !!this._def.checks.find((ch) => ch.kind === "duration");
  }
  get isEmail() {
    return !!this._def.checks.find((ch) => ch.kind === "email");
  }
  get isURL() {
    return !!this._def.checks.find((ch) => ch.kind === "url");
  }
  get isEmoji() {
    return !!this._def.checks.find((ch) => ch.kind === "emoji");
  }
  get isUUID() {
    return !!this._def.checks.find((ch) => ch.kind === "uuid");
  }
  get isNANOID() {
    return !!this._def.checks.find((ch) => ch.kind === "nanoid");
  }
  get isCUID() {
    return !!this._def.checks.find((ch) => ch.kind === "cuid");
  }
  get isCUID2() {
    return !!this._def.checks.find((ch) => ch.kind === "cuid2");
  }
  get isULID() {
    return !!this._def.checks.find((ch) => ch.kind === "ulid");
  }
  get isIP() {
    return !!this._def.checks.find((ch) => ch.kind === "ip");
  }
  get isCIDR() {
    return !!this._def.checks.find((ch) => ch.kind === "cidr");
  }
  get isBase64() {
    return !!this._def.checks.find((ch) => ch.kind === "base64");
  }
  get isBase64url() {
    return !!this._def.checks.find((ch) => ch.kind === "base64url");
  }
  get minLength() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxLength() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
};
ZodString.create = (params) => {
  return new ZodString({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodString,
    coerce: params?.coerce ?? false,
    ...processCreateParams(params)
  });
};
function floatSafeRemainder(val, step) {
  const valDecCount = (val.toString().split(".")[1] || "").length;
  const stepDecCount = (step.toString().split(".")[1] || "").length;
  const decCount = valDecCount > stepDecCount ? valDecCount : stepDecCount;
  const valInt = Number.parseInt(val.toFixed(decCount).replace(".", ""));
  const stepInt = Number.parseInt(step.toFixed(decCount).replace(".", ""));
  return valInt % stepInt / 10 ** decCount;
}
var ZodNumber = class _ZodNumber extends ZodType {
  constructor() {
    super(...arguments);
    this.min = this.gte;
    this.max = this.lte;
    this.step = this.multipleOf;
  }
  _parse(input) {
    if (this._def.coerce) {
      input.data = Number(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.number) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.number,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    let ctx = void 0;
    const status = new ParseStatus();
    for (const check of this._def.checks) {
      if (check.kind === "int") {
        if (!util.isInteger(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_type,
            expected: "integer",
            received: "float",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "min") {
        const tooSmall = check.inclusive ? input.data < check.value : input.data <= check.value;
        if (tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            minimum: check.value,
            type: "number",
            inclusive: check.inclusive,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        const tooBig = check.inclusive ? input.data > check.value : input.data >= check.value;
        if (tooBig) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            maximum: check.value,
            type: "number",
            inclusive: check.inclusive,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "multipleOf") {
        if (floatSafeRemainder(input.data, check.value) !== 0) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_multiple_of,
            multipleOf: check.value,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "finite") {
        if (!Number.isFinite(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_finite,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  gte(value, message) {
    return this.setLimit("min", value, true, errorUtil.toString(message));
  }
  gt(value, message) {
    return this.setLimit("min", value, false, errorUtil.toString(message));
  }
  lte(value, message) {
    return this.setLimit("max", value, true, errorUtil.toString(message));
  }
  lt(value, message) {
    return this.setLimit("max", value, false, errorUtil.toString(message));
  }
  setLimit(kind, value, inclusive, message) {
    return new _ZodNumber({
      ...this._def,
      checks: [
        ...this._def.checks,
        {
          kind,
          value,
          inclusive,
          message: errorUtil.toString(message)
        }
      ]
    });
  }
  _addCheck(check) {
    return new _ZodNumber({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  int(message) {
    return this._addCheck({
      kind: "int",
      message: errorUtil.toString(message)
    });
  }
  positive(message) {
    return this._addCheck({
      kind: "min",
      value: 0,
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  negative(message) {
    return this._addCheck({
      kind: "max",
      value: 0,
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  nonpositive(message) {
    return this._addCheck({
      kind: "max",
      value: 0,
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  nonnegative(message) {
    return this._addCheck({
      kind: "min",
      value: 0,
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  multipleOf(value, message) {
    return this._addCheck({
      kind: "multipleOf",
      value,
      message: errorUtil.toString(message)
    });
  }
  finite(message) {
    return this._addCheck({
      kind: "finite",
      message: errorUtil.toString(message)
    });
  }
  safe(message) {
    return this._addCheck({
      kind: "min",
      inclusive: true,
      value: Number.MIN_SAFE_INTEGER,
      message: errorUtil.toString(message)
    })._addCheck({
      kind: "max",
      inclusive: true,
      value: Number.MAX_SAFE_INTEGER,
      message: errorUtil.toString(message)
    });
  }
  get minValue() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxValue() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
  get isInt() {
    return !!this._def.checks.find((ch) => ch.kind === "int" || ch.kind === "multipleOf" && util.isInteger(ch.value));
  }
  get isFinite() {
    let max = null;
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "finite" || ch.kind === "int" || ch.kind === "multipleOf") {
        return true;
      } else if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      } else if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return Number.isFinite(min) && Number.isFinite(max);
  }
};
ZodNumber.create = (params) => {
  return new ZodNumber({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodNumber,
    coerce: params?.coerce || false,
    ...processCreateParams(params)
  });
};
var ZodBigInt = class _ZodBigInt extends ZodType {
  constructor() {
    super(...arguments);
    this.min = this.gte;
    this.max = this.lte;
  }
  _parse(input) {
    if (this._def.coerce) {
      try {
        input.data = BigInt(input.data);
      } catch {
        return this._getInvalidInput(input);
      }
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.bigint) {
      return this._getInvalidInput(input);
    }
    let ctx = void 0;
    const status = new ParseStatus();
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        const tooSmall = check.inclusive ? input.data < check.value : input.data <= check.value;
        if (tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            type: "bigint",
            minimum: check.value,
            inclusive: check.inclusive,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        const tooBig = check.inclusive ? input.data > check.value : input.data >= check.value;
        if (tooBig) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            type: "bigint",
            maximum: check.value,
            inclusive: check.inclusive,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "multipleOf") {
        if (input.data % check.value !== BigInt(0)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_multiple_of,
            multipleOf: check.value,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  _getInvalidInput(input) {
    const ctx = this._getOrReturnCtx(input);
    addIssueToContext(ctx, {
      code: ZodIssueCode.invalid_type,
      expected: ZodParsedType.bigint,
      received: ctx.parsedType
    });
    return INVALID;
  }
  gte(value, message) {
    return this.setLimit("min", value, true, errorUtil.toString(message));
  }
  gt(value, message) {
    return this.setLimit("min", value, false, errorUtil.toString(message));
  }
  lte(value, message) {
    return this.setLimit("max", value, true, errorUtil.toString(message));
  }
  lt(value, message) {
    return this.setLimit("max", value, false, errorUtil.toString(message));
  }
  setLimit(kind, value, inclusive, message) {
    return new _ZodBigInt({
      ...this._def,
      checks: [
        ...this._def.checks,
        {
          kind,
          value,
          inclusive,
          message: errorUtil.toString(message)
        }
      ]
    });
  }
  _addCheck(check) {
    return new _ZodBigInt({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  positive(message) {
    return this._addCheck({
      kind: "min",
      value: BigInt(0),
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  negative(message) {
    return this._addCheck({
      kind: "max",
      value: BigInt(0),
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  nonpositive(message) {
    return this._addCheck({
      kind: "max",
      value: BigInt(0),
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  nonnegative(message) {
    return this._addCheck({
      kind: "min",
      value: BigInt(0),
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  multipleOf(value, message) {
    return this._addCheck({
      kind: "multipleOf",
      value,
      message: errorUtil.toString(message)
    });
  }
  get minValue() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxValue() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
};
ZodBigInt.create = (params) => {
  return new ZodBigInt({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodBigInt,
    coerce: params?.coerce ?? false,
    ...processCreateParams(params)
  });
};
var ZodBoolean = class extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = Boolean(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.boolean) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.boolean,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodBoolean.create = (params) => {
  return new ZodBoolean({
    typeName: ZodFirstPartyTypeKind.ZodBoolean,
    coerce: params?.coerce || false,
    ...processCreateParams(params)
  });
};
var ZodDate = class _ZodDate extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = new Date(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.date) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.date,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    if (Number.isNaN(input.data.getTime())) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_date
      });
      return INVALID;
    }
    const status = new ParseStatus();
    let ctx = void 0;
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        if (input.data.getTime() < check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            message: check.message,
            inclusive: true,
            exact: false,
            minimum: check.value,
            type: "date"
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        if (input.data.getTime() > check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            message: check.message,
            inclusive: true,
            exact: false,
            maximum: check.value,
            type: "date"
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return {
      status: status.value,
      value: new Date(input.data.getTime())
    };
  }
  _addCheck(check) {
    return new _ZodDate({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  min(minDate, message) {
    return this._addCheck({
      kind: "min",
      value: minDate.getTime(),
      message: errorUtil.toString(message)
    });
  }
  max(maxDate, message) {
    return this._addCheck({
      kind: "max",
      value: maxDate.getTime(),
      message: errorUtil.toString(message)
    });
  }
  get minDate() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min != null ? new Date(min) : null;
  }
  get maxDate() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max != null ? new Date(max) : null;
  }
};
ZodDate.create = (params) => {
  return new ZodDate({
    checks: [],
    coerce: params?.coerce || false,
    typeName: ZodFirstPartyTypeKind.ZodDate,
    ...processCreateParams(params)
  });
};
var ZodSymbol = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.symbol) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.symbol,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodSymbol.create = (params) => {
  return new ZodSymbol({
    typeName: ZodFirstPartyTypeKind.ZodSymbol,
    ...processCreateParams(params)
  });
};
var ZodUndefined = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.undefined) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.undefined,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodUndefined.create = (params) => {
  return new ZodUndefined({
    typeName: ZodFirstPartyTypeKind.ZodUndefined,
    ...processCreateParams(params)
  });
};
var ZodNull = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.null) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.null,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodNull.create = (params) => {
  return new ZodNull({
    typeName: ZodFirstPartyTypeKind.ZodNull,
    ...processCreateParams(params)
  });
};
var ZodAny = class extends ZodType {
  constructor() {
    super(...arguments);
    this._any = true;
  }
  _parse(input) {
    return OK(input.data);
  }
};
ZodAny.create = (params) => {
  return new ZodAny({
    typeName: ZodFirstPartyTypeKind.ZodAny,
    ...processCreateParams(params)
  });
};
var ZodUnknown = class extends ZodType {
  constructor() {
    super(...arguments);
    this._unknown = true;
  }
  _parse(input) {
    return OK(input.data);
  }
};
ZodUnknown.create = (params) => {
  return new ZodUnknown({
    typeName: ZodFirstPartyTypeKind.ZodUnknown,
    ...processCreateParams(params)
  });
};
var ZodNever = class extends ZodType {
  _parse(input) {
    const ctx = this._getOrReturnCtx(input);
    addIssueToContext(ctx, {
      code: ZodIssueCode.invalid_type,
      expected: ZodParsedType.never,
      received: ctx.parsedType
    });
    return INVALID;
  }
};
ZodNever.create = (params) => {
  return new ZodNever({
    typeName: ZodFirstPartyTypeKind.ZodNever,
    ...processCreateParams(params)
  });
};
var ZodVoid = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.undefined) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.void,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodVoid.create = (params) => {
  return new ZodVoid({
    typeName: ZodFirstPartyTypeKind.ZodVoid,
    ...processCreateParams(params)
  });
};
var ZodArray = class _ZodArray extends ZodType {
  _parse(input) {
    const { ctx, status } = this._processInputParams(input);
    const def = this._def;
    if (ctx.parsedType !== ZodParsedType.array) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.array,
        received: ctx.parsedType
      });
      return INVALID;
    }
    if (def.exactLength !== null) {
      const tooBig = ctx.data.length > def.exactLength.value;
      const tooSmall = ctx.data.length < def.exactLength.value;
      if (tooBig || tooSmall) {
        addIssueToContext(ctx, {
          code: tooBig ? ZodIssueCode.too_big : ZodIssueCode.too_small,
          minimum: tooSmall ? def.exactLength.value : void 0,
          maximum: tooBig ? def.exactLength.value : void 0,
          type: "array",
          inclusive: true,
          exact: true,
          message: def.exactLength.message
        });
        status.dirty();
      }
    }
    if (def.minLength !== null) {
      if (ctx.data.length < def.minLength.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_small,
          minimum: def.minLength.value,
          type: "array",
          inclusive: true,
          exact: false,
          message: def.minLength.message
        });
        status.dirty();
      }
    }
    if (def.maxLength !== null) {
      if (ctx.data.length > def.maxLength.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_big,
          maximum: def.maxLength.value,
          type: "array",
          inclusive: true,
          exact: false,
          message: def.maxLength.message
        });
        status.dirty();
      }
    }
    if (ctx.common.async) {
      return Promise.all([...ctx.data].map((item, i) => {
        return def.type._parseAsync(new ParseInputLazyPath(ctx, item, ctx.path, i));
      })).then((result2) => {
        return ParseStatus.mergeArray(status, result2);
      });
    }
    const result = [...ctx.data].map((item, i) => {
      return def.type._parseSync(new ParseInputLazyPath(ctx, item, ctx.path, i));
    });
    return ParseStatus.mergeArray(status, result);
  }
  get element() {
    return this._def.type;
  }
  min(minLength, message) {
    return new _ZodArray({
      ...this._def,
      minLength: { value: minLength, message: errorUtil.toString(message) }
    });
  }
  max(maxLength, message) {
    return new _ZodArray({
      ...this._def,
      maxLength: { value: maxLength, message: errorUtil.toString(message) }
    });
  }
  length(len, message) {
    return new _ZodArray({
      ...this._def,
      exactLength: { value: len, message: errorUtil.toString(message) }
    });
  }
  nonempty(message) {
    return this.min(1, message);
  }
};
ZodArray.create = (schema, params) => {
  return new ZodArray({
    type: schema,
    minLength: null,
    maxLength: null,
    exactLength: null,
    typeName: ZodFirstPartyTypeKind.ZodArray,
    ...processCreateParams(params)
  });
};
function deepPartialify(schema) {
  if (schema instanceof ZodObject) {
    const newShape = {};
    for (const key in schema.shape) {
      const fieldSchema = schema.shape[key];
      newShape[key] = ZodOptional.create(deepPartialify(fieldSchema));
    }
    return new ZodObject({
      ...schema._def,
      shape: () => newShape
    });
  } else if (schema instanceof ZodArray) {
    return new ZodArray({
      ...schema._def,
      type: deepPartialify(schema.element)
    });
  } else if (schema instanceof ZodOptional) {
    return ZodOptional.create(deepPartialify(schema.unwrap()));
  } else if (schema instanceof ZodNullable) {
    return ZodNullable.create(deepPartialify(schema.unwrap()));
  } else if (schema instanceof ZodTuple) {
    return ZodTuple.create(schema.items.map((item) => deepPartialify(item)));
  } else {
    return schema;
  }
}
var ZodObject = class _ZodObject extends ZodType {
  constructor() {
    super(...arguments);
    this._cached = null;
    this.nonstrict = this.passthrough;
    this.augment = this.extend;
  }
  _getCached() {
    if (this._cached !== null)
      return this._cached;
    const shape = this._def.shape();
    const keys = util.objectKeys(shape);
    this._cached = { shape, keys };
    return this._cached;
  }
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.object) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    const { status, ctx } = this._processInputParams(input);
    const { shape, keys: shapeKeys } = this._getCached();
    const extraKeys = [];
    if (!(this._def.catchall instanceof ZodNever && this._def.unknownKeys === "strip")) {
      for (const key in ctx.data) {
        if (!shapeKeys.includes(key)) {
          extraKeys.push(key);
        }
      }
    }
    const pairs = [];
    for (const key of shapeKeys) {
      const keyValidator = shape[key];
      const value = ctx.data[key];
      pairs.push({
        key: { status: "valid", value: key },
        value: keyValidator._parse(new ParseInputLazyPath(ctx, value, ctx.path, key)),
        alwaysSet: key in ctx.data
      });
    }
    if (this._def.catchall instanceof ZodNever) {
      const unknownKeys = this._def.unknownKeys;
      if (unknownKeys === "passthrough") {
        for (const key of extraKeys) {
          pairs.push({
            key: { status: "valid", value: key },
            value: { status: "valid", value: ctx.data[key] }
          });
        }
      } else if (unknownKeys === "strict") {
        if (extraKeys.length > 0) {
          addIssueToContext(ctx, {
            code: ZodIssueCode.unrecognized_keys,
            keys: extraKeys
          });
          status.dirty();
        }
      } else if (unknownKeys === "strip") {
      } else {
        throw new Error(`Internal ZodObject error: invalid unknownKeys value.`);
      }
    } else {
      const catchall = this._def.catchall;
      for (const key of extraKeys) {
        const value = ctx.data[key];
        pairs.push({
          key: { status: "valid", value: key },
          value: catchall._parse(
            new ParseInputLazyPath(ctx, value, ctx.path, key)
            //, ctx.child(key), value, getParsedType(value)
          ),
          alwaysSet: key in ctx.data
        });
      }
    }
    if (ctx.common.async) {
      return Promise.resolve().then(async () => {
        const syncPairs = [];
        for (const pair of pairs) {
          const key = await pair.key;
          const value = await pair.value;
          syncPairs.push({
            key,
            value,
            alwaysSet: pair.alwaysSet
          });
        }
        return syncPairs;
      }).then((syncPairs) => {
        return ParseStatus.mergeObjectSync(status, syncPairs);
      });
    } else {
      return ParseStatus.mergeObjectSync(status, pairs);
    }
  }
  get shape() {
    return this._def.shape();
  }
  strict(message) {
    errorUtil.errToObj;
    return new _ZodObject({
      ...this._def,
      unknownKeys: "strict",
      ...message !== void 0 ? {
        errorMap: (issue, ctx) => {
          const defaultError = this._def.errorMap?.(issue, ctx).message ?? ctx.defaultError;
          if (issue.code === "unrecognized_keys")
            return {
              message: errorUtil.errToObj(message).message ?? defaultError
            };
          return {
            message: defaultError
          };
        }
      } : {}
    });
  }
  strip() {
    return new _ZodObject({
      ...this._def,
      unknownKeys: "strip"
    });
  }
  passthrough() {
    return new _ZodObject({
      ...this._def,
      unknownKeys: "passthrough"
    });
  }
  // const AugmentFactory =
  //   <Def extends ZodObjectDef>(def: Def) =>
  //   <Augmentation extends ZodRawShape>(
  //     augmentation: Augmentation
  //   ): ZodObject<
  //     extendShape<ReturnType<Def["shape"]>, Augmentation>,
  //     Def["unknownKeys"],
  //     Def["catchall"]
  //   > => {
  //     return new ZodObject({
  //       ...def,
  //       shape: () => ({
  //         ...def.shape(),
  //         ...augmentation,
  //       }),
  //     }) as any;
  //   };
  extend(augmentation) {
    return new _ZodObject({
      ...this._def,
      shape: () => ({
        ...this._def.shape(),
        ...augmentation
      })
    });
  }
  /**
   * Prior to zod@1.0.12 there was a bug in the
   * inferred type of merged objects. Please
   * upgrade if you are experiencing issues.
   */
  merge(merging) {
    const merged = new _ZodObject({
      unknownKeys: merging._def.unknownKeys,
      catchall: merging._def.catchall,
      shape: () => ({
        ...this._def.shape(),
        ...merging._def.shape()
      }),
      typeName: ZodFirstPartyTypeKind.ZodObject
    });
    return merged;
  }
  // merge<
  //   Incoming extends AnyZodObject,
  //   Augmentation extends Incoming["shape"],
  //   NewOutput extends {
  //     [k in keyof Augmentation | keyof Output]: k extends keyof Augmentation
  //       ? Augmentation[k]["_output"]
  //       : k extends keyof Output
  //       ? Output[k]
  //       : never;
  //   },
  //   NewInput extends {
  //     [k in keyof Augmentation | keyof Input]: k extends keyof Augmentation
  //       ? Augmentation[k]["_input"]
  //       : k extends keyof Input
  //       ? Input[k]
  //       : never;
  //   }
  // >(
  //   merging: Incoming
  // ): ZodObject<
  //   extendShape<T, ReturnType<Incoming["_def"]["shape"]>>,
  //   Incoming["_def"]["unknownKeys"],
  //   Incoming["_def"]["catchall"],
  //   NewOutput,
  //   NewInput
  // > {
  //   const merged: any = new ZodObject({
  //     unknownKeys: merging._def.unknownKeys,
  //     catchall: merging._def.catchall,
  //     shape: () =>
  //       objectUtil.mergeShapes(this._def.shape(), merging._def.shape()),
  //     typeName: ZodFirstPartyTypeKind.ZodObject,
  //   }) as any;
  //   return merged;
  // }
  setKey(key, schema) {
    return this.augment({ [key]: schema });
  }
  // merge<Incoming extends AnyZodObject>(
  //   merging: Incoming
  // ): //ZodObject<T & Incoming["_shape"], UnknownKeys, Catchall> = (merging) => {
  // ZodObject<
  //   extendShape<T, ReturnType<Incoming["_def"]["shape"]>>,
  //   Incoming["_def"]["unknownKeys"],
  //   Incoming["_def"]["catchall"]
  // > {
  //   // const mergedShape = objectUtil.mergeShapes(
  //   //   this._def.shape(),
  //   //   merging._def.shape()
  //   // );
  //   const merged: any = new ZodObject({
  //     unknownKeys: merging._def.unknownKeys,
  //     catchall: merging._def.catchall,
  //     shape: () =>
  //       objectUtil.mergeShapes(this._def.shape(), merging._def.shape()),
  //     typeName: ZodFirstPartyTypeKind.ZodObject,
  //   }) as any;
  //   return merged;
  // }
  catchall(index) {
    return new _ZodObject({
      ...this._def,
      catchall: index
    });
  }
  pick(mask) {
    const shape = {};
    for (const key of util.objectKeys(mask)) {
      if (mask[key] && this.shape[key]) {
        shape[key] = this.shape[key];
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => shape
    });
  }
  omit(mask) {
    const shape = {};
    for (const key of util.objectKeys(this.shape)) {
      if (!mask[key]) {
        shape[key] = this.shape[key];
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => shape
    });
  }
  /**
   * @deprecated
   */
  deepPartial() {
    return deepPartialify(this);
  }
  partial(mask) {
    const newShape = {};
    for (const key of util.objectKeys(this.shape)) {
      const fieldSchema = this.shape[key];
      if (mask && !mask[key]) {
        newShape[key] = fieldSchema;
      } else {
        newShape[key] = fieldSchema.optional();
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => newShape
    });
  }
  required(mask) {
    const newShape = {};
    for (const key of util.objectKeys(this.shape)) {
      if (mask && !mask[key]) {
        newShape[key] = this.shape[key];
      } else {
        const fieldSchema = this.shape[key];
        let newField = fieldSchema;
        while (newField instanceof ZodOptional) {
          newField = newField._def.innerType;
        }
        newShape[key] = newField;
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => newShape
    });
  }
  keyof() {
    return createZodEnum(util.objectKeys(this.shape));
  }
};
ZodObject.create = (shape, params) => {
  return new ZodObject({
    shape: () => shape,
    unknownKeys: "strip",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
ZodObject.strictCreate = (shape, params) => {
  return new ZodObject({
    shape: () => shape,
    unknownKeys: "strict",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
ZodObject.lazycreate = (shape, params) => {
  return new ZodObject({
    shape,
    unknownKeys: "strip",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
var ZodUnion = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const options = this._def.options;
    function handleResults(results) {
      for (const result of results) {
        if (result.result.status === "valid") {
          return result.result;
        }
      }
      for (const result of results) {
        if (result.result.status === "dirty") {
          ctx.common.issues.push(...result.ctx.common.issues);
          return result.result;
        }
      }
      const unionErrors = results.map((result) => new ZodError(result.ctx.common.issues));
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union,
        unionErrors
      });
      return INVALID;
    }
    if (ctx.common.async) {
      return Promise.all(options.map(async (option) => {
        const childCtx = {
          ...ctx,
          common: {
            ...ctx.common,
            issues: []
          },
          parent: null
        };
        return {
          result: await option._parseAsync({
            data: ctx.data,
            path: ctx.path,
            parent: childCtx
          }),
          ctx: childCtx
        };
      })).then(handleResults);
    } else {
      let dirty = void 0;
      const issues = [];
      for (const option of options) {
        const childCtx = {
          ...ctx,
          common: {
            ...ctx.common,
            issues: []
          },
          parent: null
        };
        const result = option._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: childCtx
        });
        if (result.status === "valid") {
          return result;
        } else if (result.status === "dirty" && !dirty) {
          dirty = { result, ctx: childCtx };
        }
        if (childCtx.common.issues.length) {
          issues.push(childCtx.common.issues);
        }
      }
      if (dirty) {
        ctx.common.issues.push(...dirty.ctx.common.issues);
        return dirty.result;
      }
      const unionErrors = issues.map((issues2) => new ZodError(issues2));
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union,
        unionErrors
      });
      return INVALID;
    }
  }
  get options() {
    return this._def.options;
  }
};
ZodUnion.create = (types, params) => {
  return new ZodUnion({
    options: types,
    typeName: ZodFirstPartyTypeKind.ZodUnion,
    ...processCreateParams(params)
  });
};
var getDiscriminator = (type) => {
  if (type instanceof ZodLazy) {
    return getDiscriminator(type.schema);
  } else if (type instanceof ZodEffects) {
    return getDiscriminator(type.innerType());
  } else if (type instanceof ZodLiteral) {
    return [type.value];
  } else if (type instanceof ZodEnum) {
    return type.options;
  } else if (type instanceof ZodNativeEnum) {
    return util.objectValues(type.enum);
  } else if (type instanceof ZodDefault) {
    return getDiscriminator(type._def.innerType);
  } else if (type instanceof ZodUndefined) {
    return [void 0];
  } else if (type instanceof ZodNull) {
    return [null];
  } else if (type instanceof ZodOptional) {
    return [void 0, ...getDiscriminator(type.unwrap())];
  } else if (type instanceof ZodNullable) {
    return [null, ...getDiscriminator(type.unwrap())];
  } else if (type instanceof ZodBranded) {
    return getDiscriminator(type.unwrap());
  } else if (type instanceof ZodReadonly) {
    return getDiscriminator(type.unwrap());
  } else if (type instanceof ZodCatch) {
    return getDiscriminator(type._def.innerType);
  } else {
    return [];
  }
};
var ZodDiscriminatedUnion = class _ZodDiscriminatedUnion extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.object) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const discriminator = this.discriminator;
    const discriminatorValue = ctx.data[discriminator];
    const option = this.optionsMap.get(discriminatorValue);
    if (!option) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union_discriminator,
        options: Array.from(this.optionsMap.keys()),
        path: [discriminator]
      });
      return INVALID;
    }
    if (ctx.common.async) {
      return option._parseAsync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
    } else {
      return option._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
    }
  }
  get discriminator() {
    return this._def.discriminator;
  }
  get options() {
    return this._def.options;
  }
  get optionsMap() {
    return this._def.optionsMap;
  }
  /**
   * The constructor of the discriminated union schema. Its behaviour is very similar to that of the normal z.union() constructor.
   * However, it only allows a union of objects, all of which need to share a discriminator property. This property must
   * have a different value for each object in the union.
   * @param discriminator the name of the discriminator property
   * @param types an array of object schemas
   * @param params
   */
  static create(discriminator, options, params) {
    const optionsMap = /* @__PURE__ */ new Map();
    for (const type of options) {
      const discriminatorValues = getDiscriminator(type.shape[discriminator]);
      if (!discriminatorValues.length) {
        throw new Error(`A discriminator value for key \`${discriminator}\` could not be extracted from all schema options`);
      }
      for (const value of discriminatorValues) {
        if (optionsMap.has(value)) {
          throw new Error(`Discriminator property ${String(discriminator)} has duplicate value ${String(value)}`);
        }
        optionsMap.set(value, type);
      }
    }
    return new _ZodDiscriminatedUnion({
      typeName: ZodFirstPartyTypeKind.ZodDiscriminatedUnion,
      discriminator,
      options,
      optionsMap,
      ...processCreateParams(params)
    });
  }
};
function mergeValues(a, b) {
  const aType = getParsedType(a);
  const bType = getParsedType(b);
  if (a === b) {
    return { valid: true, data: a };
  } else if (aType === ZodParsedType.object && bType === ZodParsedType.object) {
    const bKeys = util.objectKeys(b);
    const sharedKeys = util.objectKeys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    for (const key of sharedKeys) {
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return { valid: false };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  } else if (aType === ZodParsedType.array && bType === ZodParsedType.array) {
    if (a.length !== b.length) {
      return { valid: false };
    }
    const newArray = [];
    for (let index = 0; index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return { valid: false };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  } else if (aType === ZodParsedType.date && bType === ZodParsedType.date && +a === +b) {
    return { valid: true, data: a };
  } else {
    return { valid: false };
  }
}
var ZodIntersection = class extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    const handleParsed = (parsedLeft, parsedRight) => {
      if (isAborted(parsedLeft) || isAborted(parsedRight)) {
        return INVALID;
      }
      const merged = mergeValues(parsedLeft.value, parsedRight.value);
      if (!merged.valid) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.invalid_intersection_types
        });
        return INVALID;
      }
      if (isDirty(parsedLeft) || isDirty(parsedRight)) {
        status.dirty();
      }
      return { status: status.value, value: merged.data };
    };
    if (ctx.common.async) {
      return Promise.all([
        this._def.left._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        }),
        this._def.right._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        })
      ]).then(([left, right]) => handleParsed(left, right));
    } else {
      return handleParsed(this._def.left._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      }), this._def.right._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      }));
    }
  }
};
ZodIntersection.create = (left, right, params) => {
  return new ZodIntersection({
    left,
    right,
    typeName: ZodFirstPartyTypeKind.ZodIntersection,
    ...processCreateParams(params)
  });
};
var ZodTuple = class _ZodTuple extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.array) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.array,
        received: ctx.parsedType
      });
      return INVALID;
    }
    if (ctx.data.length < this._def.items.length) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.too_small,
        minimum: this._def.items.length,
        inclusive: true,
        exact: false,
        type: "array"
      });
      return INVALID;
    }
    const rest = this._def.rest;
    if (!rest && ctx.data.length > this._def.items.length) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.too_big,
        maximum: this._def.items.length,
        inclusive: true,
        exact: false,
        type: "array"
      });
      status.dirty();
    }
    const items = [...ctx.data].map((item, itemIndex) => {
      const schema = this._def.items[itemIndex] || this._def.rest;
      if (!schema)
        return null;
      return schema._parse(new ParseInputLazyPath(ctx, item, ctx.path, itemIndex));
    }).filter((x) => !!x);
    if (ctx.common.async) {
      return Promise.all(items).then((results) => {
        return ParseStatus.mergeArray(status, results);
      });
    } else {
      return ParseStatus.mergeArray(status, items);
    }
  }
  get items() {
    return this._def.items;
  }
  rest(rest) {
    return new _ZodTuple({
      ...this._def,
      rest
    });
  }
};
ZodTuple.create = (schemas, params) => {
  if (!Array.isArray(schemas)) {
    throw new Error("You must pass an array of schemas to z.tuple([ ... ])");
  }
  return new ZodTuple({
    items: schemas,
    typeName: ZodFirstPartyTypeKind.ZodTuple,
    rest: null,
    ...processCreateParams(params)
  });
};
var ZodRecord = class _ZodRecord extends ZodType {
  get keySchema() {
    return this._def.keyType;
  }
  get valueSchema() {
    return this._def.valueType;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.object) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const pairs = [];
    const keyType = this._def.keyType;
    const valueType = this._def.valueType;
    for (const key in ctx.data) {
      pairs.push({
        key: keyType._parse(new ParseInputLazyPath(ctx, key, ctx.path, key)),
        value: valueType._parse(new ParseInputLazyPath(ctx, ctx.data[key], ctx.path, key)),
        alwaysSet: key in ctx.data
      });
    }
    if (ctx.common.async) {
      return ParseStatus.mergeObjectAsync(status, pairs);
    } else {
      return ParseStatus.mergeObjectSync(status, pairs);
    }
  }
  get element() {
    return this._def.valueType;
  }
  static create(first, second, third) {
    if (second instanceof ZodType) {
      return new _ZodRecord({
        keyType: first,
        valueType: second,
        typeName: ZodFirstPartyTypeKind.ZodRecord,
        ...processCreateParams(third)
      });
    }
    return new _ZodRecord({
      keyType: ZodString.create(),
      valueType: first,
      typeName: ZodFirstPartyTypeKind.ZodRecord,
      ...processCreateParams(second)
    });
  }
};
var ZodMap = class extends ZodType {
  get keySchema() {
    return this._def.keyType;
  }
  get valueSchema() {
    return this._def.valueType;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.map) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.map,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const keyType = this._def.keyType;
    const valueType = this._def.valueType;
    const pairs = [...ctx.data.entries()].map(([key, value], index) => {
      return {
        key: keyType._parse(new ParseInputLazyPath(ctx, key, ctx.path, [index, "key"])),
        value: valueType._parse(new ParseInputLazyPath(ctx, value, ctx.path, [index, "value"]))
      };
    });
    if (ctx.common.async) {
      const finalMap = /* @__PURE__ */ new Map();
      return Promise.resolve().then(async () => {
        for (const pair of pairs) {
          const key = await pair.key;
          const value = await pair.value;
          if (key.status === "aborted" || value.status === "aborted") {
            return INVALID;
          }
          if (key.status === "dirty" || value.status === "dirty") {
            status.dirty();
          }
          finalMap.set(key.value, value.value);
        }
        return { status: status.value, value: finalMap };
      });
    } else {
      const finalMap = /* @__PURE__ */ new Map();
      for (const pair of pairs) {
        const key = pair.key;
        const value = pair.value;
        if (key.status === "aborted" || value.status === "aborted") {
          return INVALID;
        }
        if (key.status === "dirty" || value.status === "dirty") {
          status.dirty();
        }
        finalMap.set(key.value, value.value);
      }
      return { status: status.value, value: finalMap };
    }
  }
};
ZodMap.create = (keyType, valueType, params) => {
  return new ZodMap({
    valueType,
    keyType,
    typeName: ZodFirstPartyTypeKind.ZodMap,
    ...processCreateParams(params)
  });
};
var ZodSet = class _ZodSet extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.set) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.set,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const def = this._def;
    if (def.minSize !== null) {
      if (ctx.data.size < def.minSize.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_small,
          minimum: def.minSize.value,
          type: "set",
          inclusive: true,
          exact: false,
          message: def.minSize.message
        });
        status.dirty();
      }
    }
    if (def.maxSize !== null) {
      if (ctx.data.size > def.maxSize.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_big,
          maximum: def.maxSize.value,
          type: "set",
          inclusive: true,
          exact: false,
          message: def.maxSize.message
        });
        status.dirty();
      }
    }
    const valueType = this._def.valueType;
    function finalizeSet(elements2) {
      const parsedSet = /* @__PURE__ */ new Set();
      for (const element of elements2) {
        if (element.status === "aborted")
          return INVALID;
        if (element.status === "dirty")
          status.dirty();
        parsedSet.add(element.value);
      }
      return { status: status.value, value: parsedSet };
    }
    const elements = [...ctx.data.values()].map((item, i) => valueType._parse(new ParseInputLazyPath(ctx, item, ctx.path, i)));
    if (ctx.common.async) {
      return Promise.all(elements).then((elements2) => finalizeSet(elements2));
    } else {
      return finalizeSet(elements);
    }
  }
  min(minSize, message) {
    return new _ZodSet({
      ...this._def,
      minSize: { value: minSize, message: errorUtil.toString(message) }
    });
  }
  max(maxSize, message) {
    return new _ZodSet({
      ...this._def,
      maxSize: { value: maxSize, message: errorUtil.toString(message) }
    });
  }
  size(size, message) {
    return this.min(size, message).max(size, message);
  }
  nonempty(message) {
    return this.min(1, message);
  }
};
ZodSet.create = (valueType, params) => {
  return new ZodSet({
    valueType,
    minSize: null,
    maxSize: null,
    typeName: ZodFirstPartyTypeKind.ZodSet,
    ...processCreateParams(params)
  });
};
var ZodFunction = class _ZodFunction extends ZodType {
  constructor() {
    super(...arguments);
    this.validate = this.implement;
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.function) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.function,
        received: ctx.parsedType
      });
      return INVALID;
    }
    function makeArgsIssue(args, error) {
      return makeIssue({
        data: args,
        path: ctx.path,
        errorMaps: [ctx.common.contextualErrorMap, ctx.schemaErrorMap, getErrorMap(), en_default].filter((x) => !!x),
        issueData: {
          code: ZodIssueCode.invalid_arguments,
          argumentsError: error
        }
      });
    }
    function makeReturnsIssue(returns, error) {
      return makeIssue({
        data: returns,
        path: ctx.path,
        errorMaps: [ctx.common.contextualErrorMap, ctx.schemaErrorMap, getErrorMap(), en_default].filter((x) => !!x),
        issueData: {
          code: ZodIssueCode.invalid_return_type,
          returnTypeError: error
        }
      });
    }
    const params = { errorMap: ctx.common.contextualErrorMap };
    const fn = ctx.data;
    if (this._def.returns instanceof ZodPromise) {
      const me = this;
      return OK(async function(...args) {
        const error = new ZodError([]);
        const parsedArgs = await me._def.args.parseAsync(args, params).catch((e) => {
          error.addIssue(makeArgsIssue(args, e));
          throw error;
        });
        const result = await Reflect.apply(fn, this, parsedArgs);
        const parsedReturns = await me._def.returns._def.type.parseAsync(result, params).catch((e) => {
          error.addIssue(makeReturnsIssue(result, e));
          throw error;
        });
        return parsedReturns;
      });
    } else {
      const me = this;
      return OK(function(...args) {
        const parsedArgs = me._def.args.safeParse(args, params);
        if (!parsedArgs.success) {
          throw new ZodError([makeArgsIssue(args, parsedArgs.error)]);
        }
        const result = Reflect.apply(fn, this, parsedArgs.data);
        const parsedReturns = me._def.returns.safeParse(result, params);
        if (!parsedReturns.success) {
          throw new ZodError([makeReturnsIssue(result, parsedReturns.error)]);
        }
        return parsedReturns.data;
      });
    }
  }
  parameters() {
    return this._def.args;
  }
  returnType() {
    return this._def.returns;
  }
  args(...items) {
    return new _ZodFunction({
      ...this._def,
      args: ZodTuple.create(items).rest(ZodUnknown.create())
    });
  }
  returns(returnType) {
    return new _ZodFunction({
      ...this._def,
      returns: returnType
    });
  }
  implement(func) {
    const validatedFunc = this.parse(func);
    return validatedFunc;
  }
  strictImplement(func) {
    const validatedFunc = this.parse(func);
    return validatedFunc;
  }
  static create(args, returns, params) {
    return new _ZodFunction({
      args: args ? args : ZodTuple.create([]).rest(ZodUnknown.create()),
      returns: returns || ZodUnknown.create(),
      typeName: ZodFirstPartyTypeKind.ZodFunction,
      ...processCreateParams(params)
    });
  }
};
var ZodLazy = class extends ZodType {
  get schema() {
    return this._def.getter();
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const lazySchema = this._def.getter();
    return lazySchema._parse({ data: ctx.data, path: ctx.path, parent: ctx });
  }
};
ZodLazy.create = (getter, params) => {
  return new ZodLazy({
    getter,
    typeName: ZodFirstPartyTypeKind.ZodLazy,
    ...processCreateParams(params)
  });
};
var ZodLiteral = class extends ZodType {
  _parse(input) {
    if (input.data !== this._def.value) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_literal,
        expected: this._def.value
      });
      return INVALID;
    }
    return { status: "valid", value: input.data };
  }
  get value() {
    return this._def.value;
  }
};
ZodLiteral.create = (value, params) => {
  return new ZodLiteral({
    value,
    typeName: ZodFirstPartyTypeKind.ZodLiteral,
    ...processCreateParams(params)
  });
};
function createZodEnum(values, params) {
  return new ZodEnum({
    values,
    typeName: ZodFirstPartyTypeKind.ZodEnum,
    ...processCreateParams(params)
  });
}
var ZodEnum = class _ZodEnum extends ZodType {
  _parse(input) {
    if (typeof input.data !== "string") {
      const ctx = this._getOrReturnCtx(input);
      const expectedValues = this._def.values;
      addIssueToContext(ctx, {
        expected: util.joinValues(expectedValues),
        received: ctx.parsedType,
        code: ZodIssueCode.invalid_type
      });
      return INVALID;
    }
    if (!this._cache) {
      this._cache = new Set(this._def.values);
    }
    if (!this._cache.has(input.data)) {
      const ctx = this._getOrReturnCtx(input);
      const expectedValues = this._def.values;
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_enum_value,
        options: expectedValues
      });
      return INVALID;
    }
    return OK(input.data);
  }
  get options() {
    return this._def.values;
  }
  get enum() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  get Values() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  get Enum() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  extract(values, newDef = this._def) {
    return _ZodEnum.create(values, {
      ...this._def,
      ...newDef
    });
  }
  exclude(values, newDef = this._def) {
    return _ZodEnum.create(this.options.filter((opt) => !values.includes(opt)), {
      ...this._def,
      ...newDef
    });
  }
};
ZodEnum.create = createZodEnum;
var ZodNativeEnum = class extends ZodType {
  _parse(input) {
    const nativeEnumValues = util.getValidEnumValues(this._def.values);
    const ctx = this._getOrReturnCtx(input);
    if (ctx.parsedType !== ZodParsedType.string && ctx.parsedType !== ZodParsedType.number) {
      const expectedValues = util.objectValues(nativeEnumValues);
      addIssueToContext(ctx, {
        expected: util.joinValues(expectedValues),
        received: ctx.parsedType,
        code: ZodIssueCode.invalid_type
      });
      return INVALID;
    }
    if (!this._cache) {
      this._cache = new Set(util.getValidEnumValues(this._def.values));
    }
    if (!this._cache.has(input.data)) {
      const expectedValues = util.objectValues(nativeEnumValues);
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_enum_value,
        options: expectedValues
      });
      return INVALID;
    }
    return OK(input.data);
  }
  get enum() {
    return this._def.values;
  }
};
ZodNativeEnum.create = (values, params) => {
  return new ZodNativeEnum({
    values,
    typeName: ZodFirstPartyTypeKind.ZodNativeEnum,
    ...processCreateParams(params)
  });
};
var ZodPromise = class extends ZodType {
  unwrap() {
    return this._def.type;
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.promise && ctx.common.async === false) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.promise,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const promisified = ctx.parsedType === ZodParsedType.promise ? ctx.data : Promise.resolve(ctx.data);
    return OK(promisified.then((data) => {
      return this._def.type.parseAsync(data, {
        path: ctx.path,
        errorMap: ctx.common.contextualErrorMap
      });
    }));
  }
};
ZodPromise.create = (schema, params) => {
  return new ZodPromise({
    type: schema,
    typeName: ZodFirstPartyTypeKind.ZodPromise,
    ...processCreateParams(params)
  });
};
var ZodEffects = class extends ZodType {
  innerType() {
    return this._def.schema;
  }
  sourceType() {
    return this._def.schema._def.typeName === ZodFirstPartyTypeKind.ZodEffects ? this._def.schema.sourceType() : this._def.schema;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    const effect = this._def.effect || null;
    const checkCtx = {
      addIssue: (arg) => {
        addIssueToContext(ctx, arg);
        if (arg.fatal) {
          status.abort();
        } else {
          status.dirty();
        }
      },
      get path() {
        return ctx.path;
      }
    };
    checkCtx.addIssue = checkCtx.addIssue.bind(checkCtx);
    if (effect.type === "preprocess") {
      const processed = effect.transform(ctx.data, checkCtx);
      if (ctx.common.async) {
        return Promise.resolve(processed).then(async (processed2) => {
          if (status.value === "aborted")
            return INVALID;
          const result = await this._def.schema._parseAsync({
            data: processed2,
            path: ctx.path,
            parent: ctx
          });
          if (result.status === "aborted")
            return INVALID;
          if (result.status === "dirty")
            return DIRTY(result.value);
          if (status.value === "dirty")
            return DIRTY(result.value);
          return result;
        });
      } else {
        if (status.value === "aborted")
          return INVALID;
        const result = this._def.schema._parseSync({
          data: processed,
          path: ctx.path,
          parent: ctx
        });
        if (result.status === "aborted")
          return INVALID;
        if (result.status === "dirty")
          return DIRTY(result.value);
        if (status.value === "dirty")
          return DIRTY(result.value);
        return result;
      }
    }
    if (effect.type === "refinement") {
      const executeRefinement = (acc) => {
        const result = effect.refinement(acc, checkCtx);
        if (ctx.common.async) {
          return Promise.resolve(result);
        }
        if (result instanceof Promise) {
          throw new Error("Async refinement encountered during synchronous parse operation. Use .parseAsync instead.");
        }
        return acc;
      };
      if (ctx.common.async === false) {
        const inner = this._def.schema._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (inner.status === "aborted")
          return INVALID;
        if (inner.status === "dirty")
          status.dirty();
        executeRefinement(inner.value);
        return { status: status.value, value: inner.value };
      } else {
        return this._def.schema._parseAsync({ data: ctx.data, path: ctx.path, parent: ctx }).then((inner) => {
          if (inner.status === "aborted")
            return INVALID;
          if (inner.status === "dirty")
            status.dirty();
          return executeRefinement(inner.value).then(() => {
            return { status: status.value, value: inner.value };
          });
        });
      }
    }
    if (effect.type === "transform") {
      if (ctx.common.async === false) {
        const base = this._def.schema._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (!isValid(base))
          return INVALID;
        const result = effect.transform(base.value, checkCtx);
        if (result instanceof Promise) {
          throw new Error(`Asynchronous transform encountered during synchronous parse operation. Use .parseAsync instead.`);
        }
        return { status: status.value, value: result };
      } else {
        return this._def.schema._parseAsync({ data: ctx.data, path: ctx.path, parent: ctx }).then((base) => {
          if (!isValid(base))
            return INVALID;
          return Promise.resolve(effect.transform(base.value, checkCtx)).then((result) => ({
            status: status.value,
            value: result
          }));
        });
      }
    }
    util.assertNever(effect);
  }
};
ZodEffects.create = (schema, effect, params) => {
  return new ZodEffects({
    schema,
    typeName: ZodFirstPartyTypeKind.ZodEffects,
    effect,
    ...processCreateParams(params)
  });
};
ZodEffects.createWithPreprocess = (preprocess, schema, params) => {
  return new ZodEffects({
    schema,
    effect: { type: "preprocess", transform: preprocess },
    typeName: ZodFirstPartyTypeKind.ZodEffects,
    ...processCreateParams(params)
  });
};
var ZodOptional = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType === ZodParsedType.undefined) {
      return OK(void 0);
    }
    return this._def.innerType._parse(input);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodOptional.create = (type, params) => {
  return new ZodOptional({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodOptional,
    ...processCreateParams(params)
  });
};
var ZodNullable = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType === ZodParsedType.null) {
      return OK(null);
    }
    return this._def.innerType._parse(input);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodNullable.create = (type, params) => {
  return new ZodNullable({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodNullable,
    ...processCreateParams(params)
  });
};
var ZodDefault = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    let data = ctx.data;
    if (ctx.parsedType === ZodParsedType.undefined) {
      data = this._def.defaultValue();
    }
    return this._def.innerType._parse({
      data,
      path: ctx.path,
      parent: ctx
    });
  }
  removeDefault() {
    return this._def.innerType;
  }
};
ZodDefault.create = (type, params) => {
  return new ZodDefault({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodDefault,
    defaultValue: typeof params.default === "function" ? params.default : () => params.default,
    ...processCreateParams(params)
  });
};
var ZodCatch = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const newCtx = {
      ...ctx,
      common: {
        ...ctx.common,
        issues: []
      }
    };
    const result = this._def.innerType._parse({
      data: newCtx.data,
      path: newCtx.path,
      parent: {
        ...newCtx
      }
    });
    if (isAsync(result)) {
      return result.then((result2) => {
        return {
          status: "valid",
          value: result2.status === "valid" ? result2.value : this._def.catchValue({
            get error() {
              return new ZodError(newCtx.common.issues);
            },
            input: newCtx.data
          })
        };
      });
    } else {
      return {
        status: "valid",
        value: result.status === "valid" ? result.value : this._def.catchValue({
          get error() {
            return new ZodError(newCtx.common.issues);
          },
          input: newCtx.data
        })
      };
    }
  }
  removeCatch() {
    return this._def.innerType;
  }
};
ZodCatch.create = (type, params) => {
  return new ZodCatch({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodCatch,
    catchValue: typeof params.catch === "function" ? params.catch : () => params.catch,
    ...processCreateParams(params)
  });
};
var ZodNaN = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.nan) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.nan,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return { status: "valid", value: input.data };
  }
};
ZodNaN.create = (params) => {
  return new ZodNaN({
    typeName: ZodFirstPartyTypeKind.ZodNaN,
    ...processCreateParams(params)
  });
};
var BRAND = /* @__PURE__ */ Symbol("zod_brand");
var ZodBranded = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const data = ctx.data;
    return this._def.type._parse({
      data,
      path: ctx.path,
      parent: ctx
    });
  }
  unwrap() {
    return this._def.type;
  }
};
var ZodPipeline = class _ZodPipeline extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.common.async) {
      const handleAsync = async () => {
        const inResult = await this._def.in._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (inResult.status === "aborted")
          return INVALID;
        if (inResult.status === "dirty") {
          status.dirty();
          return DIRTY(inResult.value);
        } else {
          return this._def.out._parseAsync({
            data: inResult.value,
            path: ctx.path,
            parent: ctx
          });
        }
      };
      return handleAsync();
    } else {
      const inResult = this._def.in._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
      if (inResult.status === "aborted")
        return INVALID;
      if (inResult.status === "dirty") {
        status.dirty();
        return {
          status: "dirty",
          value: inResult.value
        };
      } else {
        return this._def.out._parseSync({
          data: inResult.value,
          path: ctx.path,
          parent: ctx
        });
      }
    }
  }
  static create(a, b) {
    return new _ZodPipeline({
      in: a,
      out: b,
      typeName: ZodFirstPartyTypeKind.ZodPipeline
    });
  }
};
var ZodReadonly = class extends ZodType {
  _parse(input) {
    const result = this._def.innerType._parse(input);
    const freeze = (data) => {
      if (isValid(data)) {
        data.value = Object.freeze(data.value);
      }
      return data;
    };
    return isAsync(result) ? result.then((data) => freeze(data)) : freeze(result);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodReadonly.create = (type, params) => {
  return new ZodReadonly({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodReadonly,
    ...processCreateParams(params)
  });
};
function cleanParams(params, data) {
  const p = typeof params === "function" ? params(data) : typeof params === "string" ? { message: params } : params;
  const p2 = typeof p === "string" ? { message: p } : p;
  return p2;
}
function custom(check, _params = {}, fatal) {
  if (check)
    return ZodAny.create().superRefine((data, ctx) => {
      const r = check(data);
      if (r instanceof Promise) {
        return r.then((r2) => {
          if (!r2) {
            const params = cleanParams(_params, data);
            const _fatal = params.fatal ?? fatal ?? true;
            ctx.addIssue({ code: "custom", ...params, fatal: _fatal });
          }
        });
      }
      if (!r) {
        const params = cleanParams(_params, data);
        const _fatal = params.fatal ?? fatal ?? true;
        ctx.addIssue({ code: "custom", ...params, fatal: _fatal });
      }
      return;
    });
  return ZodAny.create();
}
var late = {
  object: ZodObject.lazycreate
};
var ZodFirstPartyTypeKind;
(function(ZodFirstPartyTypeKind2) {
  ZodFirstPartyTypeKind2["ZodString"] = "ZodString";
  ZodFirstPartyTypeKind2["ZodNumber"] = "ZodNumber";
  ZodFirstPartyTypeKind2["ZodNaN"] = "ZodNaN";
  ZodFirstPartyTypeKind2["ZodBigInt"] = "ZodBigInt";
  ZodFirstPartyTypeKind2["ZodBoolean"] = "ZodBoolean";
  ZodFirstPartyTypeKind2["ZodDate"] = "ZodDate";
  ZodFirstPartyTypeKind2["ZodSymbol"] = "ZodSymbol";
  ZodFirstPartyTypeKind2["ZodUndefined"] = "ZodUndefined";
  ZodFirstPartyTypeKind2["ZodNull"] = "ZodNull";
  ZodFirstPartyTypeKind2["ZodAny"] = "ZodAny";
  ZodFirstPartyTypeKind2["ZodUnknown"] = "ZodUnknown";
  ZodFirstPartyTypeKind2["ZodNever"] = "ZodNever";
  ZodFirstPartyTypeKind2["ZodVoid"] = "ZodVoid";
  ZodFirstPartyTypeKind2["ZodArray"] = "ZodArray";
  ZodFirstPartyTypeKind2["ZodObject"] = "ZodObject";
  ZodFirstPartyTypeKind2["ZodUnion"] = "ZodUnion";
  ZodFirstPartyTypeKind2["ZodDiscriminatedUnion"] = "ZodDiscriminatedUnion";
  ZodFirstPartyTypeKind2["ZodIntersection"] = "ZodIntersection";
  ZodFirstPartyTypeKind2["ZodTuple"] = "ZodTuple";
  ZodFirstPartyTypeKind2["ZodRecord"] = "ZodRecord";
  ZodFirstPartyTypeKind2["ZodMap"] = "ZodMap";
  ZodFirstPartyTypeKind2["ZodSet"] = "ZodSet";
  ZodFirstPartyTypeKind2["ZodFunction"] = "ZodFunction";
  ZodFirstPartyTypeKind2["ZodLazy"] = "ZodLazy";
  ZodFirstPartyTypeKind2["ZodLiteral"] = "ZodLiteral";
  ZodFirstPartyTypeKind2["ZodEnum"] = "ZodEnum";
  ZodFirstPartyTypeKind2["ZodEffects"] = "ZodEffects";
  ZodFirstPartyTypeKind2["ZodNativeEnum"] = "ZodNativeEnum";
  ZodFirstPartyTypeKind2["ZodOptional"] = "ZodOptional";
  ZodFirstPartyTypeKind2["ZodNullable"] = "ZodNullable";
  ZodFirstPartyTypeKind2["ZodDefault"] = "ZodDefault";
  ZodFirstPartyTypeKind2["ZodCatch"] = "ZodCatch";
  ZodFirstPartyTypeKind2["ZodPromise"] = "ZodPromise";
  ZodFirstPartyTypeKind2["ZodBranded"] = "ZodBranded";
  ZodFirstPartyTypeKind2["ZodPipeline"] = "ZodPipeline";
  ZodFirstPartyTypeKind2["ZodReadonly"] = "ZodReadonly";
})(ZodFirstPartyTypeKind || (ZodFirstPartyTypeKind = {}));
var instanceOfType = (cls, params = {
  message: `Input not instance of ${cls.name}`
}) => custom((data) => data instanceof cls, params);
var stringType = ZodString.create;
var numberType = ZodNumber.create;
var nanType = ZodNaN.create;
var bigIntType = ZodBigInt.create;
var booleanType = ZodBoolean.create;
var dateType = ZodDate.create;
var symbolType = ZodSymbol.create;
var undefinedType = ZodUndefined.create;
var nullType = ZodNull.create;
var anyType = ZodAny.create;
var unknownType = ZodUnknown.create;
var neverType = ZodNever.create;
var voidType = ZodVoid.create;
var arrayType = ZodArray.create;
var objectType = ZodObject.create;
var strictObjectType = ZodObject.strictCreate;
var unionType = ZodUnion.create;
var discriminatedUnionType = ZodDiscriminatedUnion.create;
var intersectionType = ZodIntersection.create;
var tupleType = ZodTuple.create;
var recordType = ZodRecord.create;
var mapType = ZodMap.create;
var setType = ZodSet.create;
var functionType = ZodFunction.create;
var lazyType = ZodLazy.create;
var literalType = ZodLiteral.create;
var enumType = ZodEnum.create;
var nativeEnumType = ZodNativeEnum.create;
var promiseType = ZodPromise.create;
var effectsType = ZodEffects.create;
var optionalType = ZodOptional.create;
var nullableType = ZodNullable.create;
var preprocessType = ZodEffects.createWithPreprocess;
var pipelineType = ZodPipeline.create;
var ostring = () => stringType().optional();
var onumber = () => numberType().optional();
var oboolean = () => booleanType().optional();
var coerce = {
  string: ((arg) => ZodString.create({ ...arg, coerce: true })),
  number: ((arg) => ZodNumber.create({ ...arg, coerce: true })),
  boolean: ((arg) => ZodBoolean.create({
    ...arg,
    coerce: true
  })),
  bigint: ((arg) => ZodBigInt.create({ ...arg, coerce: true })),
  date: ((arg) => ZodDate.create({ ...arg, coerce: true }))
};
var NEVER = INVALID;

// ts/src/domain/secrets.ts
var SECRET_REF_RE = /^(env:[A-Z][A-Z0-9_]{1,127}|keyring:[a-z0-9_.-]{1,64}\/[a-z0-9_.-]{1,128})$/;
var PLAINTEXT_SECRET_PATTERNS = [
  /\bsk-[A-Za-z0-9_-]{12,}\b/g,
  /\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi,
  /\bgh[pousr]_[A-Za-z0-9]{16,}\b/g,
  /\bAIza[0-9A-Za-z_-]{20,}\b/g,
  /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g
];
function validateSecretRef(value) {
  const trimmed = value;
  if (trimmed !== value.trim() || !trimmed) {
    throw new Error("SecretRef must be a non-empty trimmed `env:VAR` or `keyring:svc/key` value.");
  }
  for (const pat of PLAINTEXT_SECRET_PATTERNS) {
    pat.lastIndex = 0;
    if (pat.test(trimmed)) {
      throw new Error("Plaintext secret forbidden; use `env:VAR_NAME` or `keyring:service/key`.");
    }
  }
  if (!SECRET_REF_RE.test(trimmed)) {
    throw new Error(
      `Invalid SecretRef ${JSON.stringify(value)}; expected \`env:VAR_NAME\` or \`keyring:service/key\`.`
    );
  }
  return trimmed;
}
var SecretRefSchema = external_exports.string().superRefine((val, ctx) => {
  try {
    validateSecretRef(val);
  } catch (err) {
    ctx.addIssue({
      code: external_exports.ZodIssueCode.custom,
      message: err instanceof Error ? err.message : String(err)
    });
  }
});
function redactText(text) {
  let out = text;
  for (const pat of PLAINTEXT_SECRET_PATTERNS) {
    out = out.replace(pat, "[REDACTED_SECRET]");
  }
  return out;
}

// ts/src/domain/paths.ts
var IGNORED_CONTROL_DIRS = [".ai_team", ".git"];
var DRIVE_PREFIX_RE = /^[a-zA-Z]:/;
function normalizePosixRelpath(rawPath) {
  const cleaned = rawPath.replace(/\\/g, "/").trim();
  if (!cleaned) {
    throw new Error("Path must not be empty.");
  }
  if (cleaned.startsWith("/") || DRIVE_PREFIX_RE.test(cleaned)) {
    throw new Error(`Absolute path forbidden: ${rawPath}`);
  }
  const parts = [];
  for (const seg of cleaned.split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") {
      throw new Error(`Parent traversal forbidden in path: ${rawPath}`);
    }
    parts.push(seg);
  }
  if (parts.length === 0) {
    throw new Error(`Path resolved to empty relative path: ${rawPath}`);
  }
  return parts.join("/");
}
function isIgnoredControlPath(relPath) {
  const norm = normalizePosixRelpath(relPath);
  return IGNORED_CONTROL_DIRS.some((dir) => norm === dir || norm.startsWith(`${dir}/`));
}
function globToRegExp(pattern) {
  const norm = normalizePosixRelpath(pattern);
  let regex = "^";
  let i = 0;
  while (i < norm.length) {
    const ch = norm[i];
    if (ch === "*") {
      if (norm[i + 1] === "*") {
        if (norm[i + 2] === "/") {
          regex += "(?:.*/)?";
          i += 3;
          continue;
        }
        regex += ".*";
        i += 2;
        continue;
      }
      regex += "[^/]*";
      i += 1;
      continue;
    }
    if (ch === "?") {
      regex += "[^/]";
      i += 1;
      continue;
    }
    if ("\\^$+?.()|[]{}".includes(ch ?? "")) {
      regex += `\\${ch}`;
    } else {
      regex += ch;
    }
    i += 1;
  }
  regex += "$";
  return new RegExp(regex);
}
function matchesScopePattern(relPath, pattern) {
  const normPath = normalizePosixRelpath(relPath);
  const normPat = normalizePosixRelpath(pattern);
  if (normPat.endsWith("/**")) {
    const prefix = normPat.slice(0, -3);
    if (normPath === prefix || normPath.startsWith(`${prefix}/`)) {
      return true;
    }
  }
  return globToRegExp(normPat).test(normPath);
}
function toSparsePattern(pattern) {
  const norm = normalizePosixRelpath(pattern);
  if (norm.endsWith("/**")) {
    return `/${norm.slice(0, -3)}/`;
  }
  return `/${norm}`;
}
function scopePrefix(pattern) {
  const norm = normalizePosixRelpath(pattern);
  const wildcardIdx = norm.search(/[*?]/);
  if (wildcardIdx === -1) return norm;
  const head = norm.slice(0, wildcardIdx).replace(/\/+$/, "");
  return head;
}
function detectScopeOverlaps(modules) {
  const issues = [];
  for (let i = 0; i < modules.length; i += 1) {
    const modA = modules[i];
    for (let j = i + 1; j < modules.length; j += 1) {
      const modB = modules[j];
      for (const patA of modA.writeScope) {
        const pA = scopePrefix(patA);
        for (const patB of modB.writeScope) {
          const pB = scopePrefix(patB);
          const overlaps = pA === "" || pB === "" || pA === pB || pA.startsWith(`${pB}/`) || pB.startsWith(`${pA}/`) || matchesScopePattern(pA, patB) || matchesScopePattern(pB, patA);
          if (overlaps) {
            issues.push({
              moduleA: modA.moduleId,
              patternA: patA,
              moduleB: modB.moduleId,
              patternB: patB
            });
          }
        }
      }
    }
  }
  return issues;
}

// ts/src/domain/config.ts
var RESERVED_ROLE_IDS = /* @__PURE__ */ new Set(["architect", "dev", "developer", "qa", "reviewer"]);
var RESERVED_MCP_IDS = /* @__PURE__ */ new Set(["ai_team", "ai-team"]);
var MockSlotSchema = external_exports.object({
  kind: external_exports.literal("mock").default("mock"),
  slot_id: external_exports.string().min(1).default("default-mock"),
  scenario: external_exports.string().min(1).default("full_lifecycle_demo")
}).strict();
var HarnessCliSlotSchema = external_exports.object({
  kind: external_exports.literal("harness_cli"),
  slot_id: external_exports.string().min(1),
  harness_type: external_exports.enum(["deepseek_harness", "codex_cli", "claude_code", "acp_generic"]),
  command: external_exports.string().min(1),
  model: external_exports.string().min(1),
  provider: external_exports.string().min(1).nullable().optional(),
  extra_args: external_exports.array(external_exports.string()).default([]),
  env_refs: external_exports.record(external_exports.string(), SecretRefSchema).default({})
}).strict();
var OpenAICompatibleSlotSchema = external_exports.object({
  kind: external_exports.literal("openai_compatible"),
  slot_id: external_exports.string().min(1),
  base_url: external_exports.string().url(),
  model: external_exports.string().min(1),
  api_key_ref: SecretRefSchema
}).strict();
var ExecutorSlotSchema = external_exports.discriminatedUnion("kind", [
  MockSlotSchema,
  HarnessCliSlotSchema,
  OpenAICompatibleSlotSchema
]);
var ExternalMcpServerSchema = external_exports.object({
  server_id: external_exports.string().regex(/^[a-z][a-z0-9_-]{1,47}$/),
  transport: external_exports.enum(["stdio", "streamable_http"]).default("stdio"),
  command: external_exports.string().min(1).nullable().optional(),
  args: external_exports.array(external_exports.string()).default([]),
  url: external_exports.string().url().nullable().optional(),
  env_refs: external_exports.record(external_exports.string(), SecretRefSchema).default({}),
  header_refs: external_exports.record(external_exports.string(), SecretRefSchema).default({}),
  cwd: external_exports.string().min(1).nullable().optional(),
  description: external_exports.string().default("")
}).strict().superRefine((val, ctx) => {
  if (RESERVED_MCP_IDS.has(val.server_id)) {
    ctx.addIssue({
      code: external_exports.ZodIssueCode.custom,
      message: `MCP server_id ${val.server_id} is reserved for runtime bus.`
    });
  }
  if (val.transport === "stdio" && !val.command?.trim()) {
    ctx.addIssue({
      code: external_exports.ZodIssueCode.custom,
      message: `stdio MCP server ${val.server_id} requires \`command\`.`
    });
  }
  if (val.transport === "streamable_http" && !val.url) {
    ctx.addIssue({
      code: external_exports.ZodIssueCode.custom,
      message: `streamable_http MCP server ${val.server_id} requires \`url\`.`
    });
  }
});
var RoleLoadoutSchema = external_exports.object({
  mcp_servers: external_exports.array(external_exports.string()).max(12).default([]),
  skills: external_exports.array(external_exports.string()).max(12).default([]),
  enabled_plugins: external_exports.array(external_exports.string()).max(16).default([]),
  disabled_plugins: external_exports.array(external_exports.string()).max(16).default([]),
  required_tool_prefixes: external_exports.array(external_exports.string()).max(8).default([]),
  custom_instructions: external_exports.string().max(2e3).default("")
}).strict();
var CustomRoleSchema = external_exports.object({
  role_id: external_exports.string().regex(/^[a-z][a-z0-9_-]{1,31}$/),
  title: external_exports.string().min(1).max(64),
  responsibility: external_exports.string().min(1).max(1e3),
  stage: external_exports.enum(["develop", "verify", "review"]).default("review"),
  count: external_exports.number().int().min(1).max(3).default(1),
  slot_id: external_exports.string().min(1).nullable().optional(),
  write_scope: external_exports.array(external_exports.string()).default([]),
  loadout: RoleLoadoutSchema.default({})
}).strict();
var RoleAllocationSchema = external_exports.object({
  architect: external_exports.number().int().min(1).max(2).default(1),
  dev_per_module: external_exports.number().int().min(1).max(3).default(1),
  qa: external_exports.number().int().min(0).max(3).default(1),
  reviewer: external_exports.number().int().min(0).max(3).default(1),
  bugfix_mode: external_exports.enum(["module_owner", "leased_specialist"]).default("module_owner"),
  module_overrides: external_exports.record(external_exports.string(), external_exports.number().int().min(1).max(3)).default({})
}).strict();
var ReasoningEffortSchema = external_exports.enum(["low", "medium", "high", "xhigh", "max"]);
var ModelBindingSchema = external_exports.object({
  default_slot_id: external_exports.string().min(1).default("default-mock"),
  role_overrides: external_exports.record(external_exports.string(), external_exports.string()).default({}),
  agent_overrides: external_exports.record(external_exports.string(), external_exports.string()).default({}),
  role_reasoning_effort: external_exports.record(external_exports.string(), ReasoningEffortSchema).default({})
}).strict();
var EscalationPolicySchema = external_exports.object({
  isolation_mode: external_exports.enum(["write_guard", "strict_sparse"]).default("write_guard"),
  hide_tests_from_devs: external_exports.boolean().default(true),
  max_debate_rounds: external_exports.number().int().min(1).max(10).default(3),
  max_fix_retries: external_exports.number().int().min(1).max(10).default(3),
  max_concurrent_agents: external_exports.number().int().min(1).max(8).default(3),
  turn_timeout_seconds: external_exports.number().int().min(30).max(1800).default(300),
  budget_limit_usd: external_exports.number().gt(0).max(500).default(10),
  require_plan_approval: external_exports.boolean().default(true),
  require_delivery_approval: external_exports.boolean().default(true)
}).strict();
var TeamProfileSchema = external_exports.object({
  schema_version: external_exports.literal("1.0").default("1.0"),
  roles: RoleAllocationSchema.default({}),
  models: ModelBindingSchema.default({}),
  policy: EscalationPolicySchema.default({}),
  custom_roles: external_exports.array(CustomRoleSchema).max(8).default([]),
  mcp_registry: external_exports.array(ExternalMcpServerSchema).max(16).default([]),
  role_loadouts: external_exports.record(external_exports.string(), RoleLoadoutSchema).default({})
}).strict().superRefine((val, ctx) => {
  const seenRoles = /* @__PURE__ */ new Set();
  for (const cr of val.custom_roles) {
    if (RESERVED_ROLE_IDS.has(cr.role_id)) {
      ctx.addIssue({
        code: external_exports.ZodIssueCode.custom,
        message: `Custom role_id ${cr.role_id} conflicts with built-in role.`
      });
    }
    if (seenRoles.has(cr.role_id)) {
      ctx.addIssue({
        code: external_exports.ZodIssueCode.custom,
        message: `Duplicate custom role_id: ${cr.role_id}`
      });
    }
    seenRoles.add(cr.role_id);
  }
  const seenMcps = /* @__PURE__ */ new Set();
  for (const srv of val.mcp_registry) {
    if (seenMcps.has(srv.server_id)) {
      ctx.addIssue({
        code: external_exports.ZodIssueCode.custom,
        message: `Duplicate MCP server_id: ${srv.server_id}`
      });
    }
    seenMcps.add(srv.server_id);
  }
});
var GlobalConfigFileSchema = external_exports.object({
  $schema: external_exports.string().optional(),
  schema_version: external_exports.literal("1.0").default("1.0"),
  profile: TeamProfileSchema.default({}),
  slots: external_exports.array(ExecutorSlotSchema).default([{ kind: "mock", slot_id: "default-mock", scenario: "full_lifecycle_demo" }])
}).strict();
function mergeLoadouts(base, extra) {
  const uniq = (a, b) => [.../* @__PURE__ */ new Set([...a, ...b])];
  const instructions = [base.custom_instructions.trim(), extra.custom_instructions.trim()].filter(Boolean).join("\n");
  return {
    mcp_servers: uniq(base.mcp_servers, extra.mcp_servers).slice(0, 12),
    skills: uniq(base.skills, extra.skills).slice(0, 12),
    enabled_plugins: uniq(base.enabled_plugins, extra.enabled_plugins).slice(0, 16),
    disabled_plugins: uniq(base.disabled_plugins, extra.disabled_plugins).slice(0, 16),
    required_tool_prefixes: uniq(base.required_tool_prefixes, extra.required_tool_prefixes).slice(0, 8),
    custom_instructions: instructions.slice(0, 2e3)
  };
}
function resolveLoadoutForAgent(profile, agentId, role, moduleId) {
  let loadout;
  for (const cr of profile.custom_roles) {
    if (agentId.startsWith(`${cr.role_id}-`)) {
      loadout = cr.loadout;
      break;
    }
  }
  if (!loadout) {
    loadout = profile.role_loadouts[agentId];
  }
  if (!loadout) {
    const baseRole = profile.role_loadouts[role] ?? (role === "developer" ? profile.role_loadouts["dev"] : void 0);
    const modOverlay = moduleId ? profile.role_loadouts[`module:${moduleId}`] : void 0;
    if (baseRole && modOverlay) {
      loadout = mergeLoadouts(baseRole, modOverlay);
    } else {
      loadout = modOverlay ?? baseRole;
    }
  }
  const effective = loadout ?? RoleLoadoutSchema.parse({});
  const byId = new Map(profile.mcp_registry.map((m) => [m.server_id, m]));
  const equippedMcps = effective.mcp_servers.map((id) => byId.get(id)).filter((m) => m !== void 0);
  return { loadout: effective, equippedMcps };
}

// ts/src/domain/adapter-models.ts
var MAX_THREAD_HISTORY_MESSAGES = 12;
function renderWakeupPrompt(pack, incremental = false) {
  const lines = [];
  if (!incremental) {
    lines.push(
      "=== 1. ROLE CHARTER & CONSTRAINTS ===",
      `project_goal: ${pack.goal || "(see active tickets)"}`,
      `agent_id: ${pack.agentId} | role: ${pack.role} | module: ${pack.moduleId ?? "global"}`,
      `write_scope: ${pack.writeScope.join(", ") || "(read-only)"}`,
      `read_contracts: ${pack.readContracts.join(", ") || "(none)"}`,
      `frozen_paths: ${pack.frozenPaths.join(", ") || "(none)"}`
    );
    if (pack.roleTitle || pack.roleInstructions) {
      lines.push(`custom_role: ${pack.roleTitle || pack.role} \u2014 ${pack.roleInstructions}`.trim());
    }
    if (pack.equippedMcpServers.length > 0) {
      lines.push(`equipped_mcp_servers: ${pack.equippedMcpServers.join(", ")}`);
    }
    if (pack.requiredToolPrefixes.length > 0) {
      const req = pack.requiredToolPrefixes.join(", ");
      lines.push(
        `MANDATORY_TOOL_GATE: Before completing work you MUST actually invoke external tool(s) matching [${req}]. Self-reporting without real tool calls will be rejected.`
      );
    }
    if (pack.equippedSkills.length > 0) {
      lines.push("", "=== EQUIPPED ROLE SKILLS ===");
      for (const [skillName, skillBody] of pack.equippedSkills) {
        lines.push(`--- Skill: ${skillName} ---`, skillBody);
      }
    }
    lines.push(
      "RULES: Never modify files outside write_scope; never invoke native subagents; on directive SUSPEND_NOW_WRITE_HANDOFF call write_handoff then exit immediately.",
      ""
    );
  } else {
    lines.push(
      `=== INCREMENTAL WAKEUP (${pack.agentId} | write_scope: ${pack.writeScope.join(", ") || "read-only"}) ===`
    );
  }
  lines.push(
    "=== 2. INTEGRATION BASELINE ===",
    `integration_rev=v${pack.integrationRevId} git_sha=${pack.integrationSha} contract_epoch=${pack.contractEpoch}`
  );
  if (pack.contractEpochChanged) {
    lines.push("WARNING: CONTRACT_EPOCH_CHANGED \u2014 review updated contracts before coding.");
  }
  lines.push("", "=== 3. LAST HANDOFF NOTES ===", pack.handoffNotes.trim() || "(empty \u2014 first wakeup)");
  lines.push("", "=== 4. INBOX & ACTIVE THREADS ===");
  if (pack.unreadMessages.length === 0 && pack.threadHistories.length === 0) {
    lines.push("(no unread messages)");
  }
  for (const msg of pack.unreadMessages) {
    lines.push(
      `[UNREAD #${msg.msgId} thread=${msg.threadId} v${msg.basedOnRevId}] ${msg.senderId} (${msg.kind}/${msg.stance ?? "-"}): ${msg.content}`
    );
  }
  for (const th of pack.threadHistories) {
    lines.push(
      `[THREAD ${th.threadId} state=${th.state} round=${th.debateRound}/${th.maxRounds}] ${th.topic}`
    );
    if (th.foldedEarlierCount > 0) {
      lines.push(`  ... (${th.foldedEarlierCount} earlier messages folded) ...`);
    }
    for (const msg of th.recentMessages) {
      lines.push(`  - ${msg.senderId} (v${msg.basedOnRevId}, ${msg.stance ?? "-"}): ${msg.content}`);
    }
  }
  lines.push("", "=== 5. ACTIVE TICKETS & HUMAN DIRECTIVES ===");
  if (pack.humanDirective.trim()) {
    lines.push(`[HUMAN DIRECTIVE] ${pack.humanDirective.trim()}`);
  }
  if (pack.activeTickets.length === 0) {
    lines.push("(no active tickets)");
  }
  for (const t of pack.activeTickets) {
    lines.push(
      `- ${t.ticketId} [${t.kind}/${t.state}] (v${t.basedOnRevId}, fails=${t.consecutiveFails}): ${t.title} \u2014 ${t.objective}`
    );
    if (t.humanGuidance) {
      lines.push(`  [HUMAN DIRECTIVE] ${t.humanGuidance}`);
    }
  }
  if (pack.lastFailureLogTail.trim()) {
    lines.push("LAST_FAILURE_LOG_TAIL:", pack.lastFailureLogTail.trim());
  }
  return lines.join("\n");
}

// ts/src/domain/process-spec.ts
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
function discoverDshExecutable(options) {
  const platform = options?.platform ?? process.platform;
  const env = options?.env ?? process.env;
  const homeDir = options?.homeDir ?? os.homedir();
  const execPath = options?.execPath ?? process.execPath;
  const exists = options?.existsSync ?? fs.existsSync;
  const candidates = [];
  for (const key of ["DSH_BIN", "DEEPSEEK_HARNESS_CLI"]) {
    const val = env[key]?.trim();
    if (val) candidates.push(val);
  }
  if (execPath) {
    const execDir = path.dirname(execPath);
    if (platform === "win32") {
      candidates.push(path.join(execDir, "resources", "runtime", "cli", "bin", "dsh.cmd"));
    } else if (platform === "darwin") {
      candidates.push(path.resolve(execDir, "..", "Resources", "runtime", "cli", "bin", "dsh"));
    } else {
      candidates.push(path.join(execDir, "resources", "runtime", "cli", "bin", "dsh"));
    }
  }
  const rawPath = env.PATH ?? env.Path ?? "";
  const pathSep = platform === "win32" ? ";" : ":";
  const binNames = platform === "win32" ? ["dsh.cmd", "dsh.exe", "dsh"] : ["dsh"];
  for (const dir of rawPath.split(pathSep)) {
    const trimmed = dir.trim();
    if (!trimmed) continue;
    for (const bin of binNames) {
      candidates.push(path.join(trimmed, bin));
    }
  }
  if (platform === "win32") {
    const localAppData = env.LOCALAPPDATA?.trim() ?? "";
    const programFiles = env.ProgramFiles?.trim() ?? "";
    if (localAppData) {
      candidates.push(
        path.join(localAppData, "Programs", "DeepSeek Harness", "resources", "runtime", "cli", "bin", "dsh.cmd")
      );
    }
    if (programFiles) {
      candidates.push(
        path.join(programFiles, "DeepSeek Harness", "resources", "runtime", "cli", "bin", "dsh.cmd")
      );
    }
  } else if (platform === "darwin") {
    candidates.push(
      "/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh",
      path.join(homeDir, "Applications", "DeepSeek Harness.app", "Contents", "Resources", "runtime", "cli", "bin", "dsh"),
      "/opt/homebrew/bin/dsh",
      "/usr/local/bin/dsh"
    );
  } else {
    candidates.push(
      "/usr/local/bin/dsh",
      path.join(homeDir, ".local", "bin", "dsh"),
      "/opt/DeepSeek Harness/resources/runtime/cli/bin/dsh"
    );
  }
  const seen = /* @__PURE__ */ new Set();
  for (const cand of candidates) {
    if (!cand || seen.has(cand)) continue;
    seen.add(cand);
    if (exists(cand)) return cand;
  }
  return null;
}
function discoverCodexExecutable(options) {
  const platform = options?.platform ?? process.platform;
  const env = options?.env ?? process.env;
  const homeDir = options?.homeDir ?? os.homedir();
  const exists = options?.existsSync ?? fs.existsSync;
  const readFile = options?.readFileSync ?? fs.readFileSync;
  const readDir = options?.readdirSync ?? ((dir) => fs.readdirSync(dir));
  const candidates = [];
  for (const key of ["CODEX_BIN", "CODEX_CLI_PATH"]) {
    const val = env[key]?.trim();
    if (val) candidates.push(val);
  }
  const codexHome = env.CODEX_HOME?.trim() || path.join(homeDir, ".codex");
  const configToml = path.join(codexHome, "config.toml");
  if (exists(configToml)) {
    try {
      const raw = readFile(configToml, "utf8");
      const m = /^\s*CODEX_CLI_PATH\s*=\s*(['"])([^'"]+)\1/m.exec(raw);
      if (m?.[2]?.trim()) {
        const val = m[1] === '"' ? m[2].replace(/\\\\/g, "\\") : m[2];
        candidates.push(val.trim());
      }
    } catch {
    }
  }
  const rawPath = env.PATH ?? env.Path ?? "";
  const pathSep = platform === "win32" ? ";" : ":";
  const binNames = platform === "win32" ? ["codex.exe", "codex.cmd", "codex"] : ["codex"];
  for (const dir of rawPath.split(pathSep)) {
    const trimmed = dir.trim();
    if (!trimmed) continue;
    for (const bin of binNames) {
      candidates.push(path.join(trimmed, bin));
    }
  }
  if (platform === "win32") {
    const programFiles = env.ProgramFiles?.trim() || "C:\\Program Files";
    const winApps = path.join(programFiles, "WindowsApps");
    if (exists(winApps)) {
      try {
        const dirs = readDir(winApps).filter((name) => /^OpenAI\.Codex_\d/i.test(name)).sort().reverse();
        for (const dir of dirs) {
          candidates.push(path.join(winApps, dir, "app", "resources", "codex.exe"));
        }
      } catch {
      }
    }
    const localAppData = env.LOCALAPPDATA?.trim() ?? "";
    if (localAppData) {
      candidates.push(
        path.join(localAppData, "Programs", "Codex", "resources", "codex.exe"),
        path.join(localAppData, "Microsoft", "WindowsApps", "codex.exe")
      );
    }
    const appData = env.APPDATA?.trim() ?? "";
    if (appData) {
      candidates.push(path.join(appData, "npm", "codex.cmd"));
    }
  } else if (platform === "darwin") {
    candidates.push(
      "/Applications/Codex.app/Contents/Resources/codex",
      "/Applications/ChatGPT.app/Contents/Resources/codex",
      path.join(homeDir, "Applications", "Codex.app", "Contents", "Resources", "codex"),
      path.join(homeDir, "Applications", "ChatGPT.app", "Contents", "Resources", "codex"),
      "/opt/homebrew/bin/codex",
      "/usr/local/bin/codex",
      path.join(homeDir, ".local", "bin", "codex"),
      path.join(homeDir, ".npm-global", "bin", "codex")
    );
  } else {
    candidates.push(
      "/usr/local/bin/codex",
      path.join(homeDir, ".local", "bin", "codex"),
      path.join(homeDir, ".npm-global", "bin", "codex")
    );
  }
  const seen = /* @__PURE__ */ new Set();
  for (const cand of candidates) {
    if (!cand || seen.has(cand)) continue;
    seen.add(cand);
    if (exists(cand)) return cand;
  }
  return null;
}
function unwrapElectronCmdShim(cmdPath, options) {
  const exists = options?.existsSync ?? fs.existsSync;
  const readFile = options?.readFileSync ?? fs.readFileSync;
  if (!exists(cmdPath)) return null;
  let content;
  try {
    content = readFile(cmdPath, "utf8");
  } catch {
    return null;
  }
  if (!/ELECTRON_RUN_AS_NODE\s*=\s*1/i.test(content)) {
    return null;
  }
  const cmdDir = path.dirname(path.resolve(cmdPath));
  const lineMatch = /"%~dp0([^"]+)"\s+(?:(--expose-internals)\s+)?"%~dp0([^"]+)"\s+%\*/i.exec(content);
  if (!lineMatch?.[1] || !lineMatch[3]) {
    return null;
  }
  const exeRel = lineMatch[1].replace(/^[\\/]+/, "");
  const flag = lineMatch[2];
  const scriptRel = lineMatch[3].replace(/^[\\/]+/, "");
  const resolvedExe = path.resolve(cmdDir, exeRel);
  const resolvedScript = path.resolve(cmdDir, scriptRel);
  if (!exists(resolvedExe)) {
    return null;
  }
  const prefixArgs = flag ? [flag, resolvedScript] : [resolvedScript];
  return {
    command: resolvedExe,
    prefixArgs,
    envOverlay: { ELECTRON_RUN_AS_NODE: "1" }
  };
}
function quoteCmdToken(token, isBareCommand) {
  const cleaned = token.replace(/[\r\n\0]/g, " ");
  if (isBareCommand && /^[A-Za-z0-9._-]+$/.test(cleaned)) {
    return cleaned;
  }
  if (/^[A-Za-z0-9._:/\\=-]+$/.test(cleaned)) {
    return cleaned;
  }
  const escaped = cleaned.replace(/"/g, '""');
  return `"${escaped}"`;
}
function resolveBareWindowsCommand(command, env, exists) {
  if (/[\\/]/.test(command) || /\.[a-z0-9]+$/i.test(command)) {
    return command;
  }
  const rawPath = env.PATH ?? env.Path ?? "";
  const exts = [".exe", ".com", ".cmd", ".bat"];
  for (const dir of rawPath.split(";")) {
    const trimmed = dir.trim();
    if (!trimmed) continue;
    for (const ext of exts) {
      const candidate = path.join(trimmed, `${command}${ext}`);
      if (exists(candidate)) {
        return candidate;
      }
    }
  }
  return command;
}
function resolvePortableSpawn(command, args, options) {
  const platform = options?.platform ?? process.platform;
  const env = options?.env ?? process.env;
  const exists = options?.existsSync ?? fs.existsSync;
  let resolvedCommand = command;
  if (command === "dsh" || command === "dsh.cmd") {
    const discovered = discoverDshExecutable(options);
    if (discovered) {
      resolvedCommand = discovered;
    }
  } else if (command === "codex" || command === "codex.exe" || command === "codex.cmd") {
    const discovered = discoverCodexExecutable(options);
    if (discovered) {
      resolvedCommand = discovered;
    }
  } else if (platform === "win32") {
    resolvedCommand = resolveBareWindowsCommand(command, env, exists);
  }
  if (platform === "win32" && /\.(cmd|bat)$/i.test(resolvedCommand)) {
    const unwrapped = unwrapElectronCmdShim(resolvedCommand, {
      existsSync: options?.existsSync,
      readFileSync: options?.readFileSync
    });
    if (unwrapped) {
      return {
        command: unwrapped.command,
        args: [...unwrapped.prefixArgs, ...args],
        envOverlay: unwrapped.envOverlay,
        windowsVerbatimArguments: false
      };
    }
    const comSpec = env.ComSpec?.trim() || "cmd.exe";
    const cmdTokens = [
      quoteCmdToken(resolvedCommand, true),
      ...args.map((a) => quoteCmdToken(a, false))
    ];
    return {
      command: comSpec,
      args: ["/d", "/s", "/c", `"${cmdTokens.join(" ")}"`],
      envOverlay: {},
      windowsVerbatimArguments: true
    };
  }
  return {
    command: resolvedCommand,
    args: [...args],
    envOverlay: {},
    windowsVerbatimArguments: false
  };
}

// ts/src/adapters/codex-app-rpc.ts
import { spawn } from "node:child_process";
import readline from "node:readline";
var CodexAppServerClient = class {
  command;
  envOverlay;
  onNotification;
  onServerRequest;
  child = null;
  initPromise = null;
  nextId = 1;
  pending = /* @__PURE__ */ new Map();
  constructor(options) {
    this.command = options.command;
    this.envOverlay = options.envOverlay ?? {};
    this.onNotification = options.onNotification;
    this.onServerRequest = options.onServerRequest;
  }
  get isRunning() {
    return this.child !== null && !this.child.killed && this.child.exitCode === null;
  }
  async ensureStarted() {
    if (this.isRunning && this.initPromise) {
      return this.initPromise;
    }
    this.initPromise = this.spawnAndInitialize();
    try {
      await this.initPromise;
    } catch (err) {
      this.initPromise = null;
      throw err;
    }
  }
  async spawnAndInitialize() {
    const spec = resolvePortableSpawn(this.command, ["app-server"]);
    const child = spawn(spec.command, [...spec.args], {
      env: { ...process.env, ...spec.envOverlay, ...this.envOverlay },
      shell: false,
      windowsHide: true,
      windowsVerbatimArguments: spec.windowsVerbatimArguments,
      stdio: ["pipe", "pipe", "pipe"]
    });
    this.child = child;
    await new Promise((resolve, reject) => {
      child.once("error", (err) => reject(err));
      child.once("spawn", () => resolve());
    });
    child.once("exit", (code) => {
      if (this.child === child) {
        this.child = null;
        this.initPromise = null;
      }
      for (const [id, p] of this.pending) {
        clearTimeout(p.timer);
        p.reject(new Error(`codex app-server exited (code=${String(code)})`));
        this.pending.delete(id);
      }
    });
    if (child.stdout) {
      const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
      rl.on("line", (line) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        let msg;
        try {
          msg = JSON.parse(trimmed);
        } catch {
          return;
        }
        this.handleIncoming(msg);
      });
    }
    await this.request(
      "initialize",
      {
        clientInfo: { name: "harness-team", title: "AI Team Orchestrator", version: "2.0.0" },
        capabilities: { experimentalApi: true }
      },
      15e3
    );
    this.notify("initialized", {});
  }
  handleIncoming(msg) {
    const hasId = msg.id !== void 0 && msg.id !== null;
    const method = typeof msg.method === "string" ? msg.method : null;
    if (hasId && !method) {
      const id = Number(msg.id);
      const pending = this.pending.get(id);
      if (!pending) return;
      this.pending.delete(id);
      clearTimeout(pending.timer);
      if (msg.error && typeof msg.error === "object") {
        const errObj = msg.error;
        pending.reject(new Error(String(errObj.message ?? "Codex app-server RPC error")));
      } else {
        pending.resolve(
          typeof msg.result === "object" && msg.result !== null ? msg.result : {}
        );
      }
      return;
    }
    const params = typeof msg.params === "object" && msg.params !== null ? msg.params : {};
    if (hasId && method) {
      Promise.resolve(this.onServerRequest(method, params)).then((result) => {
        this.writeLine({ jsonrpc: "2.0", id: msg.id, result });
      }).catch((err) => {
        this.writeLine({
          jsonrpc: "2.0",
          id: msg.id,
          error: { code: -32603, message: err instanceof Error ? err.message : String(err) }
        });
      });
      return;
    }
    if (method) {
      this.onNotification(method, params);
    }
  }
  writeLine(payload) {
    if (!this.child?.stdin || this.child.stdin.destroyed) return;
    this.child.stdin.write(`${JSON.stringify(payload)}
`);
  }
  notify(method, params) {
    this.writeLine({ jsonrpc: "2.0", method, params });
  }
  request(method, params, timeoutMs = 3e4) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Codex app-server RPC timeout: ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.writeLine({ jsonrpc: "2.0", id, method, params });
    });
  }
  async dispose() {
    const child = this.child;
    this.child = null;
    this.initPromise = null;
    for (const [id, p] of this.pending) {
      clearTimeout(p.timer);
      p.reject(new Error("Codex app-server disposed"));
      this.pending.delete(id);
    }
    if (child && !child.killed) {
      child.kill();
    }
  }
};

// ts/src/adapters/codex-approval-guard.ts
import path3 from "node:path";

// ts/src/adapters/deepseek-harness.ts
import { spawn as spawn2 } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs2 from "node:fs";
import path2 from "node:path";
import readline2 from "node:readline";
var DISABLED_NATIVE_SUBAGENT_IDS = [
  "subagent",
  "subagent-spawn-in-process",
  "subagent-fork-in-process",
  "tool-subagent-control",
  "agent-team",
  "tool-agent-team",
  "tool-subagent",
  "tool-subagent-fork",
  "workflow-ptc",
  "tool-workflow"
];
function resolveSecretEnvRefs(envRefs, sourceEnv = process.env) {
  const resolved = {};
  for (const [targetVar, ref] of Object.entries(envRefs)) {
    if (ref.startsWith("env:")) {
      const srcVar = ref.slice("env:".length);
      const val = sourceEnv[srcVar];
      if (val) {
        resolved[targetVar] = val;
      }
    }
  }
  return resolved;
}
function buildDshPatchYaml(options) {
  const resolvedProvider = options.provider?.trim() ? options.provider.trim() : options.useApiKeyProvider ? "deepseek-official" : "deepseek-account";
  const lines = [
    "- id: authorization",
    "  disabled: false",
    "- id: credentials",
    "  disabled: false",
    "- id: deepseek-account",
    "  disabled: false",
    "- id: agent-default-model",
    "  config:",
    `    provider: ${resolvedProvider}`,
    `    model: ${options.model}`
  ];
  const blockedIds = new Set(DISABLED_NATIVE_SUBAGENT_IDS);
  if (options.disableNativeSubagents ?? true) {
    for (const pluginId of DISABLED_NATIVE_SUBAGENT_IDS) {
      lines.push(`- id: ${pluginId}`, "  disabled: true");
    }
  }
  for (const pid of options.enabledHostPlugins ?? []) {
    const cleaned = pid.trim();
    if (cleaned && !blockedIds.has(cleaned)) {
      lines.push(`- id: ${cleaned}`, "  disabled: false");
    }
  }
  for (const pid of options.disabledHostPlugins ?? []) {
    const cleaned = pid.trim();
    if (cleaned && !blockedIds.has(cleaned)) {
      lines.push(`- id: ${cleaned}`, "  disabled: true");
    }
  }
  const hasBusMcp = options.mcpEndpoint.startsWith("http://") || options.mcpEndpoint.startsWith("https://");
  const extraMcps = options.extraMcpServers ?? [];
  if (hasBusMcp || extraMcps.length > 0) {
    lines.push(
      "- insert:",
      "    - id: mcp-manager",
      "      name: '@deepseek-ai/dsh-mcp-manager'",
      "      inject:",
      "        - credentials",
      "      config:",
      "        servers:"
    );
    if (hasBusMcp) {
      lines.push(
        "          ai_team:",
        "            transport: streamable-http",
        `            url: "${options.mcpEndpoint}"`,
        "            headers:",
        `              Authorization: "Bearer ${options.turnToken}"`
      );
    }
    for (const srv of extraMcps) {
      lines.push(`          ${srv.server_id}:`);
      if (srv.transport === "stdio") {
        lines.push("            transport: stdio");
        lines.push(`            command: ${JSON.stringify(srv.command ?? "")}`);
        if (srv.args.length > 0) {
          lines.push(`            args: ${JSON.stringify(srv.args)}`);
        }
        if (srv.cwd) {
          lines.push(`            cwd: ${JSON.stringify(srv.cwd)}`);
        }
        const resolvedEnv = resolveSecretEnvRefs(srv.env_refs, options.sourceEnv);
        if (Object.keys(resolvedEnv).length > 0) {
          lines.push("            env:");
          for (const [k, v] of Object.entries(resolvedEnv)) {
            lines.push(`              ${k}: ${JSON.stringify(v)}`);
          }
        }
      } else {
        lines.push("            transport: streamable-http");
        lines.push(`            url: "${srv.url ?? ""}"`);
        const resolvedHdrs = resolveSecretEnvRefs(srv.header_refs, options.sourceEnv);
        if (Object.keys(resolvedHdrs).length > 0) {
          lines.push("            headers:");
          for (const [k, v] of Object.entries(resolvedHdrs)) {
            lines.push(`              ${k}: ${JSON.stringify(v)}`);
          }
        }
      }
    }
  }
  return `${lines.join("\n")}
`;
}
function normalizeDshJsonEvent(raw) {
  const evType = String(raw.type ?? "");
  if (evType === "session") {
    const sid = String(raw.sessionId ?? "");
    return {
      kind: "thought",
      summary: `dsh session started: ${sid}`,
      data: { native_session_id: sid, cwd: String(raw.cwd ?? "") },
      tokens: 0,
      costUsd: 0
    };
  }
  if (evType === "thinking") {
    const txt = redactText(String(raw.text ?? ""));
    if (!txt) return null;
    return { kind: "thought", summary: txt.slice(0, 240), data: {}, tokens: 0, costUsd: 0 };
  }
  if (evType === "tool_call") {
    const name = String(raw.tool ?? raw.name ?? raw.toolName ?? "tool");
    const kind = ["write", "edit", "patch", "write_file"].includes(name) ? "file_edit" : ["bash", "pwsh", "shell"].includes(name) ? "command" : "tool_call";
    return {
      kind,
      summary: `tool_call: ${name}`,
      data: { tool: name, call_id: String(raw.callId ?? "") },
      tokens: 0,
      costUsd: 0
    };
  }
  if (evType === "tool_result") {
    const name = String(raw.tool ?? raw.name ?? raw.toolName ?? raw.callId ?? "tool");
    const isErr = Boolean(raw.isError || raw.status === "error" || raw.status === "failed");
    return {
      kind: "tool_call",
      summary: `tool_result: ${name}${isErr ? " (error)" : ""}`,
      data: { tool: name, call_id: String(raw.callId ?? ""), is_error: isErr },
      tokens: 0,
      costUsd: 0
    };
  }
  if (evType === "status" && raw.phase === "step_end" && typeof raw.usage === "object" && raw.usage !== null) {
    const usage = raw.usage;
    const totalTokens = Number(usage.totalTokens ?? 0);
    return {
      kind: "usage",
      summary: `step usage: ${totalTokens} tokens`,
      tokens: totalTokens,
      costUsd: 0,
      data: {
        input_tokens: Number(usage.inputTokens ?? 0),
        output_tokens: Number(usage.outputTokens ?? 0)
      }
    };
  }
  if (evType === "final") {
    const reason = raw.reason;
    if (reason && reason.kind === "error") {
      const errMsg = redactText(JSON.stringify(reason.error ?? {}));
      return { kind: "error", summary: errMsg.slice(0, 300), data: {}, tokens: 0, costUsd: 0 };
    }
    const text = redactText(String(raw.text ?? ""));
    return {
      kind: "done",
      summary: text.slice(0, 300) || "dsh turn completed",
      data: { native_session_id: String(raw.sessionId ?? "") },
      tokens: 0,
      costUsd: 0
    };
  }
  return null;
}
var DeepSeekHarnessAdapter = class {
  slot;
  activeProcs = /* @__PURE__ */ new Map();
  constructor(slot) {
    this.slot = slot;
  }
  get capabilities() {
    return {
      supportsResume: true,
      supportsMcpInjection: true,
      supportsPermissionHook: true,
      reportsUsage: true,
      supportsSandbox: true
    };
  }
  /** Build the CLI arguments for a headless turn (exposed for deterministic unit tests). */
  buildCliArgs(ctx, patchPath) {
    const isIncremental = Boolean(ctx.nativeSessionId);
    const args = [
      "--profile",
      "headless",
      "--patch",
      patchPath,
      "--json",
      "--permission-mode",
      "workspace-write",
      "--approval-policy",
      "never",
      ...this.slot.extra_args
    ];
    if (ctx.nativeSessionId) {
      args.push("--session-id", ctx.nativeSessionId);
    }
    args.push(renderWakeupPrompt(ctx, isIncremental));
    return args;
  }
  async *startTurn(ctx, worktree, mcpEndpoint, policy) {
    const env = {
      ...process.env,
      ...resolveSecretEnvRefs(this.slot.env_refs)
    };
    const useApiKey = Boolean(env.DEEPSEEK_API_KEY);
    const patchYaml = buildDshPatchYaml({
      model: this.slot.model,
      useApiKeyProvider: useApiKey,
      mcpEndpoint,
      turnToken: ctx.turnToken,
      provider: this.slot.provider ?? null,
      disableNativeSubagents: policy.disableNativeSubagents,
      extraMcpServers: policy.extraMcpServers,
      enabledHostPlugins: policy.enabledHostPlugins,
      disabledHostPlugins: policy.disabledHostPlugins,
      sourceEnv: env
    });
    const patchPath = path2.resolve(
      path2.dirname(worktree),
      `.dsh_patch_${randomUUID().replace(/-/g, "").slice(0, 10)}.yml`
    );
    fs2.mkdirSync(path2.dirname(patchPath), { recursive: true });
    fs2.writeFileSync(patchPath, patchYaml, "utf8");
    const args = this.buildCliArgs(ctx, patchPath);
    const spec = resolvePortableSpawn(this.slot.command, args);
    const child = spawn2(spec.command, [...spec.args], {
      cwd: worktree,
      env: { ...env, ...spec.envOverlay },
      shell: false,
      windowsHide: true,
      windowsVerbatimArguments: spec.windowsVerbatimArguments,
      stdio: ["ignore", "pipe", "pipe"]
    });
    this.activeProcs.set(ctx.turnToken, child);
    const stderrChunks = [];
    child.stderr?.on("data", (chunk) => stderrChunks.push(chunk));
    let sawTerminal = false;
    try {
      if (child.stdout) {
        const rl = readline2.createInterface({ input: child.stdout, crlfDelay: Infinity });
        for await (const rawLine of rl) {
          const trimmed = rawLine.trim();
          if (!trimmed) continue;
          let parsed;
          try {
            parsed = JSON.parse(trimmed);
          } catch {
            continue;
          }
          if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
            const ev = normalizeDshJsonEvent(parsed);
            if (ev) {
              if (ev.kind === "done" || ev.kind === "error") {
                sawTerminal = true;
              }
              yield ev;
            }
          }
        }
      }
      const exitCode = await new Promise((resolve) => {
        if (child.exitCode !== null) {
          resolve(child.exitCode);
          return;
        }
        child.once("close", (code) => resolve(code ?? -1));
        child.once("error", () => resolve(-1));
      });
      if (!sawTerminal) {
        if (exitCode === 0) {
          yield { kind: "done", summary: "dsh exited cleanly", data: {}, tokens: 0, costUsd: 0 };
        } else {
          const errTxt = redactText(Buffer.concat(stderrChunks).toString("utf8").trim());
          yield {
            kind: "error",
            summary: `dsh exited with code ${exitCode}: ${errTxt.slice(0, 240)}`,
            data: {},
            tokens: 0,
            costUsd: 0
          };
        }
      }
    } finally {
      this.activeProcs.delete(ctx.turnToken);
      if (child.exitCode === null) {
        child.kill();
      }
      try {
        fs2.unlinkSync(patchPath);
      } catch {
      }
    }
  }
  async cancel(runToken) {
    const proc = this.activeProcs.get(runToken);
    if (proc && proc.exitCode === null) {
      proc.kill();
    }
  }
  async healthcheck() {
    const spec = resolvePortableSpawn(this.slot.command, ["--version"]);
    return new Promise((resolve) => {
      const child = spawn2(spec.command, [...spec.args], {
        env: { ...process.env, ...spec.envOverlay },
        shell: false,
        windowsHide: true,
        windowsVerbatimArguments: spec.windowsVerbatimArguments,
        stdio: "ignore"
      });
      const timer = setTimeout(() => {
        child.kill();
        resolve(false);
      }, 1e4);
      child.once("error", () => {
        clearTimeout(timer);
        resolve(false);
      });
      child.once("close", (code) => {
        clearTimeout(timer);
        resolve(code === 0);
      });
    });
  }
};

// ts/src/adapters/codex-approval-guard.ts
var FORBIDDEN_COMMAND_PATTERNS = [
  { pattern: /\bgit\s+(?:-[a-zA-Z0-9]+\s+\S+\s+)*(?:push|checkout|switch|merge|rebase|reset|worktree|update-ref|clean|sparse-checkout|commit)\b/i, reason: "Git write/branch command forbidden for isolated worker" },
  { pattern: /\bgit\s+branch\s+-[dDmM]\b/i, reason: "Git branch mutation forbidden for isolated worker" },
  { pattern: /\brm\s+-[a-z]*r[a-z]*f[a-z]*\s+(?:\/|~|\.\.)/i, reason: "Destructive root/parent delete forbidden" }
];
function toWorktreeRelPath(rawPath, worktreeRoot) {
  const trimmed = rawPath.trim();
  if (!trimmed) return null;
  if (path3.isAbsolute(trimmed)) {
    const rel = path3.relative(path3.resolve(worktreeRoot), path3.resolve(trimmed));
    if (!rel || rel.startsWith("..") || path3.isAbsolute(rel)) {
      return null;
    }
    try {
      return normalizePosixRelpath(rel);
    } catch {
      return null;
    }
  }
  try {
    return normalizePosixRelpath(trimmed);
  } catch {
    return null;
  }
}
function evaluateFileChangeApproval(targetPaths, policy) {
  if (policy.writeScope.length === 0) {
    return {
      decision: "decline",
      blockedPaths: targetPaths.length > 0 ? [...targetPaths] : ["(read-only role)"],
      reason: "Role is read-only (empty write_scope)"
    };
  }
  if (targetPaths.length === 0) {
    return { decision: "accept", blockedPaths: [], reason: "No explicit paths to reject" };
  }
  const blocked = [];
  for (const raw of targetPaths) {
    const rel = toWorktreeRelPath(raw, policy.worktreeRoot);
    if (!rel) {
      blocked.push(raw);
      continue;
    }
    if (isIgnoredControlPath(rel)) {
      blocked.push(rel);
      continue;
    }
    if (policy.frozenPaths.some((pat) => matchesScopePattern(rel, pat))) {
      blocked.push(rel);
      continue;
    }
    if (!policy.writeScope.some((pat) => matchesScopePattern(rel, pat))) {
      blocked.push(rel);
    }
  }
  if (blocked.length > 0) {
    return {
      decision: "decline",
      blockedPaths: blocked,
      reason: `Pre-write ScopeGuard blocked out-of-scope paths: ${blocked.join(", ")}`
    };
  }
  return { decision: "accept", blockedPaths: [], reason: "All target paths within write_scope" };
}
function evaluateCommandApproval(command) {
  const joined = Array.isArray(command) ? command.join(" ") : String(command ?? "");
  const trimmed = joined.trim();
  if (!trimmed) {
    return { decision: "accept", reason: "Empty command" };
  }
  for (const rule of FORBIDDEN_COMMAND_PATTERNS) {
    if (rule.pattern.test(trimmed)) {
      return { decision: "decline", reason: `${rule.reason}: ${trimmed.slice(0, 140)}` };
    }
  }
  return { decision: "accept", reason: "Command allowed within worktree sandbox" };
}
function buildCodexAppServerConfigOverlay(options) {
  const sourceEnv = options.sourceEnv ?? process.env;
  const mcpServers = {};
  if (options.mcpEndpoint.startsWith("http://") || options.mcpEndpoint.startsWith("https://")) {
    mcpServers.ai_team = {
      url: options.mcpEndpoint,
      http_headers: { Authorization: `Bearer ${options.turnToken}` },
      enabled: true
    };
  }
  for (const srv of options.extraMcpServers ?? []) {
    if (srv.transport === "streamable_http" && srv.url) {
      const headers = resolveSecretEnvRefs(srv.header_refs ?? {}, sourceEnv);
      mcpServers[srv.server_id] = {
        url: srv.url,
        enabled: true,
        ...Object.keys(headers).length > 0 ? { http_headers: headers } : {}
      };
    } else if (srv.transport === "stdio" && srv.command) {
      const envMap = resolveSecretEnvRefs(srv.env_refs ?? {}, sourceEnv);
      mcpServers[srv.server_id] = {
        command: srv.command,
        args: [...srv.args],
        enabled: true,
        ...srv.cwd ? { cwd: srv.cwd } : {},
        ...Object.keys(envMap).length > 0 ? { env: envMap } : {}
      };
    }
  }
  const plugins = {};
  for (const pid of options.enabledHostPlugins ?? []) {
    const clean = pid.trim();
    if (clean && !clean.startsWith("harness-team")) plugins[clean] = { enabled: true };
  }
  for (const pid of options.disabledHostPlugins ?? []) {
    const clean = pid.trim();
    if (clean) plugins[clean] = { enabled: false };
  }
  return {
    mcp_servers: mcpServers,
    ...Object.keys(plugins).length > 0 ? { plugins } : {},
    ...options.disableNativeSubagents ?? true ? { features: { multi_agent_v2: false } } : {}
  };
}

// ts/src/adapters/codex-app-server.ts
function pushEvent(state, ev) {
  state.queue.push(ev);
  const w = state.wake;
  state.wake = void 0;
  w?.();
}
function finishTurn(state) {
  state.done = true;
  const w = state.wake;
  state.wake = void 0;
  w?.();
}
function extractPathsFromFileChangeItem(item) {
  const paths = [];
  const changes = item.changes;
  if (Array.isArray(changes)) {
    for (const c of changes) {
      if (typeof c === "object" && c !== null && typeof c.path === "string") {
        paths.push(String(c.path));
      }
    }
  } else if (typeof changes === "object" && changes !== null) {
    paths.push(...Object.keys(changes));
  }
  return paths;
}
function formatCodexThreadTitle(ctx) {
  const roleNames = {
    architect: "\u67B6\u6784\u5E08",
    developer: "\u5F00\u53D1",
    dev: "\u5F00\u53D1",
    qa: "\u6D4B\u8BD5 QA",
    reviewer: "\u5BA1\u67E5"
  };
  const label = roleNames[ctx.role] ?? (ctx.roleTitle || ctx.role);
  const modSuffix = ctx.moduleId ? `/${ctx.moduleId}` : "";
  return `[AI Team \xB7 ${label}${modSuffix}] ${ctx.agentId}`;
}
function normalizeAppServerItem(item, threadId) {
  const itemType = String(item.type ?? "agentMessage");
  let kind = "thought";
  let toolName = null;
  let summary = "";
  if (itemType === "mcpToolCall" || itemType === "dynamicToolCall") {
    kind = "tool_call";
    toolName = String(item.tool ?? item.name ?? item.server ?? "mcp_tool");
    summary = String(item.result ?? item.text ?? toolName);
  } else if (itemType === "commandExecution") {
    kind = "command";
    toolName = "shell";
    summary = String(item.aggregatedOutput ?? item.command ?? JSON.stringify(item));
  } else if (itemType === "fileChange") {
    kind = "file_edit";
    toolName = "file_change";
    const files = extractPathsFromFileChangeItem(item);
    summary = files.length > 0 ? `Modified ${files.join(", ")}` : "File change completed";
  } else {
    kind = "thought";
    summary = String(item.text ?? item.content ?? "");
  }
  return {
    kind,
    summary: redactText(summary).slice(0, 4e3),
    data: {
      native_session_id: threadId,
      sessionId: threadId,
      ...toolName ? { tool: toolName } : {},
      itemType
    },
    tokens: 0,
    costUsd: 0
  };
}
var CodexAppServerAdapter = class {
  capabilities = {
    supportsResume: true,
    supportsMcpInjection: true,
    supportsPermissionHook: true,
    reportsUsage: true,
    supportsSandbox: true
  };
  slot;
  client;
  threadIds = /* @__PURE__ */ new Map();
  activeByThread = /* @__PURE__ */ new Map();
  activeByToken = /* @__PURE__ */ new Map();
  activeByAgent = /* @__PURE__ */ new Map();
  constructor(slot) {
    this.slot = slot;
    this.client = new CodexAppServerClient({
      command: slot.command,
      envOverlay: resolveSecretEnvRefs(slot.env_refs),
      onNotification: (method, params) => this.handleNotification(method, params),
      onServerRequest: (method, params) => this.handleServerRequest(method, params)
    });
  }
  getThreadId(runId, agentId) {
    return this.threadIds.get(`${runId}:${agentId}`);
  }
  handleNotification(method, params) {
    const threadId = typeof params.threadId === "string" ? params.threadId : null;
    if (!threadId) return;
    const state = this.activeByThread.get(threadId);
    if (!state) return;
    if (method === "turn/started") {
      const turn = params.turn;
      if (turn && typeof turn.id === "string") state.turnId = turn.id;
      return;
    }
    if (method === "item/started") {
      const item = params.item ?? {};
      if (item.type === "fileChange" && typeof item.id === "string") {
        state.itemPaths.set(item.id, extractPathsFromFileChangeItem(item));
      }
      return;
    }
    if (method === "item/completed") {
      const item = params.item ?? {};
      if (item.type === "userMessage") return;
      pushEvent(state, normalizeAppServerItem(item, threadId));
      return;
    }
    if (method === "turn/completed") {
      const turn = params.turn ?? {};
      const status = String(turn.status ?? "completed");
      if (status === "failed") {
        const errObj = turn.error;
        pushEvent(state, {
          kind: "error",
          summary: redactText(String(errObj?.message ?? "Codex app-server turn failed")),
          data: { native_session_id: threadId, errorCode: "CODEX_TURN_FAILED" },
          tokens: 0,
          costUsd: 0
        });
      } else {
        const usage = turn.usage ?? params.usage ?? {};
        const tokens = Number(usage.inputTokens ?? usage.input_tokens ?? 0) + Number(usage.outputTokens ?? usage.output_tokens ?? 0);
        pushEvent(state, {
          kind: "usage",
          summary: `Codex turn ${status}`,
          data: { native_session_id: threadId, status },
          tokens,
          costUsd: 0
        });
      }
      finishTurn(state);
    }
  }
  handleServerRequest(method, params) {
    const threadId = typeof params.threadId === "string" ? params.threadId : null;
    const state = threadId ? this.activeByThread.get(threadId) : void 0;
    if (method === "item/fileChange/requestApproval" || method === "applyPatchApproval") {
      if (!state) return { decision: "decline" };
      const itemId = String(params.itemId ?? params.callId ?? "");
      const knownPaths = state.itemPaths.get(itemId) ?? [];
      const explicitPaths = knownPaths.length > 0 ? knownPaths : typeof params.fileChanges === "object" && params.fileChanges !== null ? Object.keys(params.fileChanges) : typeof params.grantRoot === "string" ? [params.grantRoot] : [];
      const verdict = evaluateFileChangeApproval(explicitPaths, state.policy);
      if (verdict.decision === "decline") {
        pushEvent(state, {
          kind: "thought",
          summary: redactText(`[PRE-WRITE GUARD DECLINED] ${verdict.reason}`),
          data: { native_session_id: state.threadId, blockedPaths: verdict.blockedPaths },
          tokens: 0,
          costUsd: 0
        });
      }
      return { decision: verdict.decision };
    }
    if (method === "item/commandExecution/requestApproval" || method === "execCommandApproval") {
      const verdict = evaluateCommandApproval(params.command);
      if (verdict.decision === "decline" && state) {
        pushEvent(state, {
          kind: "thought",
          summary: redactText(`[COMMAND GUARD DECLINED] ${verdict.reason}`),
          data: { native_session_id: state.threadId },
          tokens: 0,
          costUsd: 0
        });
      }
      return { decision: verdict.decision };
    }
    if (method === "item/permissions/requestApproval") {
      return { decision: "decline" };
    }
    return { decision: "decline" };
  }
  async *startTurn(ctx, worktree, mcpEndpoint, policy) {
    const key = `${ctx.runId}:${ctx.agentId}`;
    const existingThreadId = this.threadIds.get(key) ?? ctx.nativeSessionId ?? null;
    const isResume = existingThreadId !== null;
    const prompt = renderWakeupPrompt(ctx, isResume);
    try {
      await this.client.ensureStarted();
    } catch (err) {
      yield {
        kind: "error",
        summary: redactText(`Failed to start codex app-server (${this.slot.command}): ${String(err)}`),
        data: { errorCode: "CODEX_APP_SERVER_SPAWN_ERROR" },
        tokens: 0,
        costUsd: 0
      };
      return;
    }
    const sandbox = policy.writeScope.length === 0 ? "read-only" : "workspace-write";
    const configOverlay = buildCodexAppServerConfigOverlay({
      mcpEndpoint,
      turnToken: ctx.turnToken,
      disableNativeSubagents: policy.disableNativeSubagents,
      extraMcpServers: policy.extraMcpServers,
      enabledHostPlugins: policy.enabledHostPlugins,
      disabledHostPlugins: policy.disabledHostPlugins
    });
    let threadId = existingThreadId;
    try {
      if (isResume && existingThreadId) {
        const res = await this.client.request("thread/resume", {
          threadId: existingThreadId,
          cwd: worktree,
          model: this.slot.model,
          sandbox,
          approvalPolicy: "on-request",
          config: configOverlay
        });
        const t = res.thread;
        threadId = typeof t?.id === "string" ? t.id : existingThreadId;
      } else {
        const res = await this.client.request("thread/start", {
          cwd: worktree,
          model: this.slot.model,
          sandbox,
          approvalPolicy: "on-request",
          config: configOverlay
        });
        const t = res.thread;
        if (!t || typeof t.id !== "string") {
          throw new Error("thread/start returned no thread.id");
        }
        threadId = t.id;
        await this.client.request("thread/name/set", { threadId, name: formatCodexThreadTitle(ctx) }, 5e3).catch(() => {
        });
      }
      this.threadIds.set(key, threadId);
    } catch (err) {
      yield {
        kind: "error",
        summary: redactText(`Codex thread init failed: ${String(err)}`),
        data: { errorCode: "CODEX_THREAD_INIT_ERROR" },
        tokens: 0,
        costUsd: 0
      };
      return;
    }
    const state = {
      runId: ctx.runId,
      agentId: ctx.agentId,
      turnToken: ctx.turnToken,
      threadId,
      turnId: null,
      policy,
      itemPaths: /* @__PURE__ */ new Map(),
      queue: [],
      done: false
    };
    this.activeByThread.set(threadId, state);
    this.activeByToken.set(ctx.turnToken, state);
    this.activeByAgent.set(key, state);
    try {
      const turnParams = {
        threadId,
        input: [{ type: "text", text: prompt }],
        model: this.slot.model
      };
      if (policy.reasoningEffort) {
        turnParams.effort = policy.reasoningEffort;
      }
      const turnRes = await this.client.request("turn/start", turnParams);
      const turnObj = turnRes.turn;
      if (turnObj && typeof turnObj.id === "string") {
        state.turnId = turnObj.id;
      }
      while (!state.done || state.queue.length > 0) {
        if (state.queue.length > 0) {
          yield state.queue.shift();
          continue;
        }
        await new Promise((resolve) => {
          state.wake = resolve;
        });
      }
    } catch (err) {
      yield {
        kind: "error",
        summary: redactText(`Codex turn/start failed: ${String(err)}`),
        data: { native_session_id: threadId, errorCode: "CODEX_TURN_START_ERROR" },
        tokens: 0,
        costUsd: 0
      };
    } finally {
      this.activeByThread.delete(threadId);
      this.activeByToken.delete(ctx.turnToken);
      this.activeByAgent.delete(key);
    }
  }
  /** Inject live human guidance directly into an in-flight Codex turn via native `turn/steer`. */
  async steerTurn(runId, agentId, guidance) {
    const state = this.activeByAgent.get(`${runId}:${agentId}`);
    if (!state || !state.turnId || state.done) return false;
    try {
      await this.client.request("turn/steer", {
        threadId: state.threadId,
        expectedTurnId: state.turnId,
        input: [{ type: "text", text: `[HUMAN INTERJECTION] ${guidance}` }]
      });
      return true;
    } catch {
      return false;
    }
  }
  async cancel(runToken) {
    const state = this.activeByToken.get(runToken);
    if (!state) return;
    if (state.turnId) {
      try {
        await this.client.request("turn/interrupt", {
          threadId: state.threadId,
          turnId: state.turnId
        }, 5e3);
      } catch {
      }
    }
    finishTurn(state);
  }
  async dispose() {
    for (const state of this.activeByToken.values()) {
      finishTurn(state);
    }
    this.activeByThread.clear();
    this.activeByToken.clear();
    this.activeByAgent.clear();
    await this.client.dispose();
  }
  async healthcheck() {
    try {
      await this.client.ensureStarted();
      return this.client.isRunning;
    } catch {
      return false;
    }
  }
};

// ts/src/adapters/codex-cli.ts
import { spawn as spawn3 } from "node:child_process";
import readline3 from "node:readline";

// ts/src/adapters/codex-cli-args.ts
function tomlStr(value) {
  return JSON.stringify(value);
}
function resolveEnvValue(ref, sourceEnv) {
  if (!ref.startsWith("env:")) return null;
  const val = sourceEnv[ref.slice("env:".length)];
  return val && val.length > 0 ? val : null;
}
function appendMcpConfigFlags(args, options) {
  const sourceEnv = options.sourceEnv ?? process.env;
  const hasBusMcp = options.mcpEndpoint.startsWith("http://") || options.mcpEndpoint.startsWith("https://");
  if (hasBusMcp) {
    args.push(
      "-c",
      `mcp_servers.ai_team.url=${tomlStr(options.mcpEndpoint)}`,
      "-c",
      `mcp_servers.ai_team.http_headers={Authorization=${tomlStr(`Bearer ${options.turnToken}`)}}`,
      "-c",
      "mcp_servers.ai_team.enabled=true"
    );
  }
  for (const srv of options.extraMcpServers ?? []) {
    const prefix = `mcp_servers.${srv.server_id}`;
    if (srv.transport === "streamable_http" && srv.url) {
      args.push("-c", `${prefix}.url=${tomlStr(srv.url)}`, "-c", `${prefix}.enabled=true`);
      const hdrPairs = [];
      for (const [k, ref] of Object.entries(srv.header_refs ?? {})) {
        const val = resolveEnvValue(ref, sourceEnv);
        if (val) hdrPairs.push(`${JSON.stringify(k)}=${tomlStr(val)}`);
      }
      if (hdrPairs.length > 0) {
        args.push("-c", `${prefix}.http_headers={${hdrPairs.join(",")}}`);
      }
    } else if (srv.transport === "stdio" && srv.command) {
      args.push("-c", `${prefix}.command=${tomlStr(srv.command)}`, "-c", `${prefix}.enabled=true`);
      if (srv.args.length > 0) {
        args.push("-c", `${prefix}.args=[${srv.args.map(tomlStr).join(",")}]`);
      }
      if (srv.cwd) {
        args.push("-c", `${prefix}.cwd=${tomlStr(srv.cwd)}`);
      }
      const envPairs = [];
      for (const [k, ref] of Object.entries(srv.env_refs ?? {})) {
        const val = resolveEnvValue(ref, sourceEnv);
        if (val) envPairs.push(`${JSON.stringify(k)}=${tomlStr(val)}`);
      }
      if (envPairs.length > 0) {
        args.push("-c", `${prefix}.env={${envPairs.join(",")}}`);
      }
    }
  }
}
function buildCodexExecArgs(options) {
  const isResume = Boolean(options.resumeSessionId);
  const args = isResume ? ["exec", "resume"] : ["exec"];
  args.push("--json", "--skip-git-repo-check");
  if (options.ignoreUserConfig ?? true) {
    args.push("--ignore-user-config");
  }
  if (!isResume) {
    args.push("-C", options.worktree, "-s", options.sandboxMode);
    if (options.disableNativeSubagents ?? true) {
      args.push("--no-subagents");
    }
  }
  if (options.model.trim()) {
    args.push("-m", options.model.trim());
  }
  if (options.reasoningEffort?.trim()) {
    args.push("--effort", options.reasoningEffort.trim());
  }
  appendMcpConfigFlags(args, options);
  if (options.extraArgs && options.extraArgs.length > 0) {
    args.push(...options.extraArgs);
  }
  if (isResume && options.resumeSessionId) {
    args.push(options.resumeSessionId);
  }
  args.push("-");
  return args;
}
function normalizeCodexJsonEvent(raw, fallbackSessionId) {
  const evType = String(raw.type ?? "thought");
  const threadId = typeof raw.thread_id === "string" && raw.thread_id ? raw.thread_id : void 0;
  const sessionId = threadId ?? fallbackSessionId;
  let kind = "thought";
  let summary = "";
  let tokens = 0;
  let errorCode = null;
  let toolName = null;
  if (evType === "thread.started" || evType === "turn.started") {
    kind = "thought";
    summary = evType === "thread.started" ? `Codex session started (${sessionId})` : "Codex turn started";
  } else if (evType === "turn.completed") {
    kind = "usage";
    const usage = typeof raw.usage === "object" && raw.usage !== null ? raw.usage : {};
    tokens = Number(usage.input_tokens ?? 0) + Number(usage.output_tokens ?? 0);
    summary = "Codex turn completed";
  } else if (evType === "turn.failed" || evType === "error") {
    kind = "error";
    const errObj = typeof raw.error === "object" && raw.error !== null ? raw.error : null;
    summary = String(errObj?.message ?? raw.message ?? raw.error ?? "Codex turn failed");
    errorCode = String(errObj?.code ?? raw.code ?? "CODEX_EXEC_ERROR");
  } else if (evType.startsWith("item.")) {
    const item = typeof raw.item === "object" && raw.item !== null ? raw.item : {};
    const itemType = String(item.type ?? "");
    if (itemType === "mcp_tool_call") {
      kind = "tool_call";
      toolName = String(item.tool ?? item.name ?? item.server ?? "mcp_tool");
      summary = String(item.result ?? item.text ?? toolName);
    } else if (itemType === "command_execution") {
      kind = "command";
      toolName = "shell";
      summary = String(item.aggregated_output ?? item.command ?? JSON.stringify(item));
    } else if (itemType === "file_change") {
      kind = "file_edit";
      toolName = "file_change";
      summary = String(item.text ?? JSON.stringify(item));
    } else {
      kind = "thought";
      summary = String(item.text ?? item.content ?? raw.text ?? "");
    }
  } else {
    summary = String(raw.message ?? raw.text ?? raw.content ?? "");
  }
  return {
    sessionId: threadId,
    event: {
      kind,
      summary: redactText(summary).slice(0, 4e3),
      data: {
        native_session_id: sessionId,
        sessionId,
        ...toolName ? { tool: toolName } : {},
        toolName,
        errorCode,
        rawType: evType
      },
      tokens,
      costUsd: 0
    }
  };
}

// ts/src/adapters/codex-cli.ts
var CodexCliAdapter = class {
  capabilities = {
    supportsResume: true,
    supportsMcpInjection: true,
    supportsPermissionHook: false,
    reportsUsage: true,
    supportsSandbox: true
  };
  slot;
  turnTimeoutMs;
  sessionIds = /* @__PURE__ */ new Map();
  activeProcesses = /* @__PURE__ */ new Map();
  constructor(slot, options) {
    this.slot = slot;
    this.turnTimeoutMs = options?.turnTimeoutMs ?? 3e5;
  }
  getSessionId(runId, agentId) {
    return this.sessionIds.get(`${runId}:${agentId}`);
  }
  async *startTurn(ctx, worktree, mcpEndpoint, policy) {
    const key = `${ctx.runId}:${ctx.agentId}`;
    const existingSessionId = this.sessionIds.get(key) ?? ctx.nativeSessionId ?? null;
    const isResume = existingSessionId !== null;
    const prompt = renderWakeupPrompt(ctx, isResume);
    const sandboxMode = policy.writeScope.length === 0 ? "read-only" : "workspace-write";
    const codexArgs = buildCodexExecArgs({
      model: this.slot.model,
      worktree,
      mcpEndpoint,
      turnToken: ctx.turnToken,
      sandboxMode,
      resumeSessionId: existingSessionId,
      reasoningEffort: policy.reasoningEffort ?? null,
      disableNativeSubagents: policy.disableNativeSubagents,
      extraMcpServers: policy.extraMcpServers,
      extraArgs: this.slot.extra_args
    });
    const spawnSpec = resolvePortableSpawn(this.slot.command, codexArgs);
    const secretOverlay = resolveSecretEnvRefs(this.slot.env_refs);
    const child = spawn3(spawnSpec.command, [...spawnSpec.args], {
      cwd: worktree,
      env: { ...process.env, ...spawnSpec.envOverlay, ...secretOverlay },
      shell: false,
      windowsHide: true,
      windowsVerbatimArguments: spawnSpec.windowsVerbatimArguments,
      stdio: ["pipe", "pipe", "pipe"]
    });
    this.activeProcesses.set(ctx.turnToken, child);
    const stderrChunks = [];
    child.stderr?.on("data", (chunk) => stderrChunks.push(chunk));
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, this.turnTimeoutMs);
    const spawnErrPromise = new Promise((resolve) => {
      child.once("error", (err) => resolve(err));
      child.once("spawn", () => resolve(null));
    });
    const closePromise = new Promise((resolve) => {
      child.once("close", (code) => resolve(code));
    });
    try {
      const spawnErr = await spawnErrPromise;
      if (spawnErr) {
        yield {
          kind: "error",
          summary: redactText(`Failed to start Codex CLI (${this.slot.command}): ${spawnErr.message}`),
          data: { errorCode: "CODEX_SPAWN_ERROR", sessionId: existingSessionId },
          tokens: 0,
          costUsd: 0
        };
        return;
      }
      if (child.stdin) {
        child.stdin.end(prompt, "utf8");
      }
      let currentSessionId = existingSessionId ?? `${ctx.runId}:${ctx.agentId}`;
      if (child.stdout) {
        const rl = readline3.createInterface({ input: child.stdout, crlfDelay: Infinity });
        for await (const line of rl) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const parsed = JSON.parse(trimmed);
            const { event, sessionId } = normalizeCodexJsonEvent(parsed, currentSessionId);
            if (sessionId) {
              currentSessionId = sessionId;
              this.sessionIds.set(key, sessionId);
            }
            yield event;
          } catch {
            yield {
              kind: "thought",
              summary: redactText(trimmed).slice(0, 4e3),
              data: { sessionId: currentSessionId },
              tokens: 0,
              costUsd: 0
            };
          }
        }
      }
      const exitCode = await closePromise;
      if (timedOut) {
        yield {
          kind: "error",
          summary: `Codex turn timed out after ${Math.round(this.turnTimeoutMs / 1e3)}s`,
          data: { errorCode: "CODEX_TIMEOUT", sessionId: currentSessionId },
          tokens: 0,
          costUsd: 0
        };
      } else if (exitCode !== 0) {
        const stderrText = redactText(Buffer.concat(stderrChunks).toString("utf8").trim());
        yield {
          kind: "error",
          summary: `Codex CLI exited with code ${exitCode}${stderrText ? `: ${stderrText.slice(0, 600)}` : ""}`,
          data: { errorCode: "CODEX_EXIT_NONZERO", sessionId: currentSessionId },
          tokens: 0,
          costUsd: 0
        };
      }
    } finally {
      clearTimeout(timer);
      this.activeProcesses.delete(ctx.turnToken);
    }
  }
  async cancel(runToken) {
    const child = this.activeProcesses.get(runToken);
    if (child && !child.killed) {
      child.kill();
    }
    this.activeProcesses.delete(runToken);
  }
  async healthcheck() {
    const spec = resolvePortableSpawn(this.slot.command, ["--version"]);
    return new Promise((resolve) => {
      const child = spawn3(spec.command, [...spec.args], {
        env: { ...process.env, ...spec.envOverlay },
        shell: false,
        windowsHide: true,
        windowsVerbatimArguments: spec.windowsVerbatimArguments,
        stdio: "ignore"
      });
      const timer = setTimeout(() => {
        child.kill();
        resolve(false);
      }, 5e3);
      child.once("error", () => {
        clearTimeout(timer);
        resolve(false);
      });
      child.once("close", (code) => {
        clearTimeout(timer);
        resolve(code === 0);
      });
    });
  }
};

// ts/src/adapters/mock-adapter.ts
import fs3 from "node:fs";
import path4 from "node:path";
var MockTurnContext = class {
  ctx;
  worktree;
  mcpCaller;
  eventsOut;
  cancelledFlag;
  constructor(options) {
    this.ctx = options.ctx;
    this.worktree = options.worktree;
    this.mcpCaller = options.mcpCaller;
    this.eventsOut = options.eventsOut;
    this.cancelledFlag = options.cancelledFlag;
  }
  get isCancelled() {
    return this.cancelledFlag.value;
  }
  emit(event) {
    this.eventsOut.push(event);
  }
  async callTool(toolName, args = {}) {
    const resp = await this.mcpCaller.callTool(this.ctx.turnToken, toolName, args);
    this.eventsOut.push({
      kind: "tool_call",
      summary: `${toolName} -> ${resp.code}`,
      data: { tool: toolName, code: resp.code, directive: resp.directive },
      tokens: 0,
      costUsd: 0
    });
    return resp;
  }
  writeFile(relPath, content) {
    const target = path4.join(this.worktree, relPath);
    fs3.mkdirSync(path4.dirname(target), { recursive: true });
    fs3.writeFileSync(target, content, "utf8");
    this.eventsOut.push({
      kind: "file_edit",
      summary: `write ${relPath}`,
      data: { path: relPath },
      tokens: 0,
      costUsd: 0
    });
    return target;
  }
  readFile(relPath) {
    return fs3.readFileSync(path4.join(this.worktree, relPath), "utf8");
  }
};
var MockAdapter = class {
  mcpCaller;
  tokensPerTurn;
  costPerTurnUsd;
  turnQueues = /* @__PURE__ */ new Map();
  dynamicHandlers = /* @__PURE__ */ new Map();
  turnCounts = /* @__PURE__ */ new Map();
  cancelFlags = /* @__PURE__ */ new Map();
  constructor(options) {
    this.mcpCaller = options.mcpCaller;
    this.tokensPerTurn = options.tokensPerTurn ?? 100;
    this.costPerTurnUsd = options.costPerTurnUsd ?? 0;
  }
  get capabilities() {
    return {
      supportsResume: false,
      supportsMcpInjection: true,
      supportsPermissionHook: true,
      reportsUsage: true,
      supportsSandbox: false
    };
  }
  turnCount(agentId) {
    return this.turnCounts.get(agentId) ?? 0;
  }
  registerAgentTurns(agentId, turns) {
    const q = this.turnQueues.get(agentId) ?? [];
    q.push(...turns);
    this.turnQueues.set(agentId, q);
  }
  registerAgentHandler(agentId, handler) {
    this.dynamicHandlers.set(agentId, handler);
  }
  async *startTurn(ctx, worktree, _mcpEndpoint, _policy) {
    const cancelFlag = { value: false };
    this.cancelFlags.set(ctx.turnToken, cancelFlag);
    const nextCount = (this.turnCounts.get(ctx.agentId) ?? 0) + 1;
    this.turnCounts.set(ctx.agentId, nextCount);
    const events = [
      {
        kind: "thought",
        summary: `Woke ${ctx.agentId} at rev v${ctx.integrationRevId}`,
        data: { turn_number: nextCount },
        tokens: 0,
        costUsd: 0
      }
    ];
    const queue = this.turnQueues.get(ctx.agentId);
    const handler = queue && queue.length > 0 ? queue.shift() : this.dynamicHandlers.get(ctx.agentId);
    const turnCtx = new MockTurnContext({
      ctx,
      worktree,
      mcpCaller: this.mcpCaller,
      eventsOut: events,
      cancelledFlag: cancelFlag
    });
    try {
      if (handler) {
        await handler(turnCtx);
      } else {
        await turnCtx.callTool("write_handoff", {
          summary: `No-op mock turn for ${ctx.agentId}`,
          next_steps: [],
          open_questions: []
        });
      }
    } finally {
      this.cancelFlags.delete(ctx.turnToken);
    }
    events.push({
      kind: "usage",
      summary: "Mock turn usage",
      data: {},
      tokens: this.tokensPerTurn,
      costUsd: this.costPerTurnUsd
    });
    events.push({
      kind: "done",
      summary: `Turn finished for ${ctx.agentId}`,
      data: {},
      tokens: 0,
      costUsd: 0
    });
    for (const ev of events) {
      yield ev;
    }
  }
  async cancel(runToken) {
    const flag = this.cancelFlags.get(runToken);
    if (flag) {
      flag.value = true;
    }
  }
  async healthcheck() {
    return true;
  }
};

// ts/src/adapters/model-catalog.ts
import fs4 from "node:fs";
import os2 from "node:os";
import path5 from "node:path";
function formatDynamicSlotId(platform, providerId, modelId) {
  const prefixMap = {
    deepseek_harness: "dsh",
    claude_code: "claude",
    codex_cli: "codex",
    openai_compatible: "openai",
    mock: "mock"
  };
  return `${prefixMap[platform] ?? platform}:${providerId}/${modelId}`;
}
function scanDshDefaultModel(homeDir) {
  const patch = path5.join(homeDir, ".dsh", "profiles", "desktop", "cordis.patch.yml");
  if (!fs4.existsSync(patch)) return [];
  try {
    const text = fs4.readFileSync(patch, "utf8");
    const blockMatch = /id:\s*agent-default-model\b[\s\S]*?(?=\r?\n-\s+id:|$)/.exec(text);
    const segment = blockMatch ? blockMatch[0] : text;
    const provMatch = /provider:\s*([^\s#]+)/.exec(segment);
    const modelMatch = /model:\s*([^\s#]+)/.exec(segment);
    if (!modelMatch?.[1]) return [];
    const prov = (provMatch?.[1] ?? "deepseek-account").replace(/^['"]|['"]$/g, "");
    const model = modelMatch[1].replace(/^['"]|['"]$/g, "");
    return [
      {
        platform: "deepseek_harness",
        provider_id: prov,
        provider_name: `DeepSeek Harness (${prov})`,
        model_id: model,
        model_name: `${model} (\u5BBF\u4E3B\u5F53\u524D\u9ED8\u8BA4)`,
        slot_id: formatDynamicSlotId("deepseek_harness", prov, model),
        source: "cli_config",
        runnable: true
      }
    ];
  } catch {
    return [];
  }
}
function scanClaudeSettings(homeDir) {
  const settingsPath = path5.join(homeDir, ".claude", "settings.json");
  if (!fs4.existsSync(settingsPath)) return [];
  try {
    const raw = JSON.parse(fs4.readFileSync(settingsPath, "utf8"));
    const envMap = typeof raw.env === "object" && raw.env !== null ? raw.env : {};
    let providerId = "anthropic";
    if (typeof envMap.ANTHROPIC_BASE_URL === "string") {
      try {
        providerId = new URL(envMap.ANTHROPIC_BASE_URL).hostname || "anthropic";
      } catch {
      }
    }
    const candidates = [];
    if (typeof raw.model === "string" && raw.model.trim()) {
      candidates.push([raw.model.trim(), "Claude Code \u5F53\u524D\u9ED8\u8BA4"]);
    }
    for (const [k, label] of [
      ["ANTHROPIC_MODEL", "Claude Code env \u9ED8\u8BA4"],
      ["ANTHROPIC_DEFAULT_OPUS_MODEL", "Claude Code Opus"],
      ["ANTHROPIC_DEFAULT_SONNET_MODEL", "Claude Code Sonnet"],
      ["ANTHROPIC_DEFAULT_HAIKU_MODEL", "Claude Code Haiku"]
    ]) {
      const v = envMap[k];
      if (typeof v === "string" && v.trim()) candidates.push([v.trim(), label]);
    }
    return candidates.map(([mid, label]) => ({
      platform: "claude_code",
      provider_id: providerId,
      provider_name: `Claude Code (${providerId})`,
      model_id: mid,
      model_name: `${mid} (${label})`,
      slot_id: formatDynamicSlotId("claude_code", providerId, mid),
      source: "cli_config",
      runnable: false
    }));
  } catch {
    return [];
  }
}
function scanCodexConfig(homeDir) {
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  const codexDir = path5.join(homeDir, ".codex");
  const cfgPath = path5.join(codexDir, "config.toml");
  let prov = "openai";
  if (fs4.existsSync(cfgPath)) {
    try {
      const text = fs4.readFileSync(cfgPath, "utf8");
      const provMatch = /^\s*model_provider\s*=\s*["']([^"']+)["']/m.exec(text);
      const modelMatch = /^\s*model\s*=\s*["']([^"']+)["']/m.exec(text);
      if (provMatch?.[1]) prov = provMatch[1];
      if (modelMatch?.[1]) {
        const mid = modelMatch[1];
        const slotId = formatDynamicSlotId("codex_cli", prov, mid);
        seen.add(slotId);
        out.push({
          platform: "codex_cli",
          provider_id: prov,
          provider_name: `Codex (${prov})`,
          model_id: mid,
          model_name: `${mid} (Codex \u5F53\u524D\u9ED8\u8BA4)`,
          slot_id: slotId,
          source: "cli_config",
          runnable: true
        });
      }
    } catch {
    }
  }
  const cachePath = path5.join(codexDir, "models_cache.json");
  if (fs4.existsSync(cachePath)) {
    try {
      const parsed = JSON.parse(fs4.readFileSync(cachePath, "utf8"));
      for (const item of parsed.models ?? []) {
        if (item.visibility === "hide") continue;
        const slug = String(item.slug ?? "").trim();
        if (!slug) continue;
        const slotId = formatDynamicSlotId("codex_cli", prov, slug);
        if (seen.has(slotId)) continue;
        seen.add(slotId);
        const display = String(item.display_name ?? slug).trim() || slug;
        out.push({
          platform: "codex_cli",
          provider_id: prov,
          provider_name: `Codex (${prov})`,
          model_id: slug,
          model_name: display === slug ? slug : `${display} (${slug})`,
          slot_id: slotId,
          source: "cli_config",
          runnable: true
        });
      }
    } catch {
    }
  }
  return out;
}
async function collectModelCatalog(options) {
  const entries = [];
  const warnings = [];
  const seen = /* @__PURE__ */ new Set();
  const add = (e) => {
    if (!seen.has(e.slot_id)) {
      seen.add(e.slot_id);
      entries.push(e);
    }
  };
  for (const slot of options.slots) {
    if (slot.kind === "mock") {
      add({
        platform: "mock",
        provider_id: "builtin",
        provider_name: "\u79BB\u7EBF\u6F14\u793A\u6A21\u5F0F",
        model_id: slot.scenario,
        model_name: "\u79BB\u7EBF\u6F14\u793A\u6A21\u5F0F (\u96F6\u6210\u672C)",
        slot_id: slot.slot_id,
        source: "builtin",
        runnable: true
      });
    } else if (slot.kind === "harness_cli") {
      const prov = slot.provider ?? slot.harness_type;
      add({
        platform: slot.harness_type,
        provider_id: prov,
        provider_name: `\u5DF2\u914D\u7F6E\u69FD\u4F4D (${slot.harness_type})`,
        model_id: slot.model,
        model_name: `${slot.model} [${slot.slot_id}]`,
        slot_id: slot.slot_id,
        source: "configured_slot",
        runnable: slot.harness_type === "deepseek_harness" || slot.harness_type === "codex_cli"
      });
    } else if (slot.kind === "openai_compatible") {
      add({
        platform: "openai_compatible",
        provider_id: slot.slot_id,
        provider_name: `OpenAI \u517C\u5BB9 (${slot.slot_id})`,
        model_id: slot.model,
        model_name: `${slot.model} [${slot.slot_id}]`,
        slot_id: slot.slot_id,
        source: "configured_slot",
        runnable: true
      });
    }
  }
  const homeDir = options.homeDir ?? os2.homedir();
  for (const e of [
    ...scanDshDefaultModel(homeDir),
    ...scanClaudeSettings(homeDir),
    ...scanCodexConfig(homeDir)
  ]) {
    add(e);
  }
  if (options.probeHttp) {
    const fetchFn = options.fetchImpl ?? fetch;
    const env = options.sourceEnv ?? process.env;
    for (const slot of options.slots) {
      if (slot.kind !== "openai_compatible") continue;
      const base = slot.base_url.replace(/\/+$/, "");
      const headers = {};
      const host = new URL(base).hostname.toLowerCase();
      const isLoopback = host === "127.0.0.1" || host === "localhost" || host === "::1";
      if (slot.api_key_ref.startsWith("env:")) {
        const envVar = slot.api_key_ref.slice("env:".length);
        const secret = env[envVar];
        if (secret) {
          headers.Authorization = `Bearer ${secret}`;
        } else if (!isLoopback) {
          warnings.push(`Skipped /models probe for ${slot.slot_id}: env ${envVar} unset`);
          continue;
        }
      }
      try {
        const resp = await fetchFn(`${base}/models`, { headers });
        if (!resp.ok) {
          warnings.push(`HTTP ${resp.status} probing ${slot.slot_id}/models`);
          continue;
        }
        const data = await resp.json();
        for (const item of (data.data ?? []).slice(0, 50)) {
          const mid = String(item.id ?? "").trim();
          if (!mid) continue;
          add({
            platform: "openai_compatible",
            provider_id: slot.slot_id,
            provider_name: `OpenAI \u517C\u5BB9 (${slot.slot_id})`,
            model_id: mid,
            model_name: mid,
            slot_id: formatDynamicSlotId("openai_compatible", slot.slot_id, mid),
            source: "http_models_api",
            runnable: true
          });
        }
      } catch (err) {
        warnings.push(`Failed /models probe for ${slot.slot_id}: ${String(err)}`);
      }
    }
  }
  return { entries, warnings };
}

// ts/src/adapters/openai-compatible.ts
import fs5 from "node:fs";
import path6 from "node:path";
var MCP_TOOL_NAMES = /* @__PURE__ */ new Set([
  "propose_plan",
  "delegate",
  "ask",
  "reply",
  "submit_work",
  "request_review",
  "submit_review",
  "report_bug",
  "propose_contract_change",
  "run_verification",
  "signoff_qa",
  "write_handoff",
  "escalate_to_human"
]);
function buildToolSpecs() {
  const specs = [
    {
      type: "function",
      function: {
        name: "read_workspace_file",
        description: "Read a UTF-8 file relative to the assigned worktree.",
        parameters: {
          type: "object",
          properties: { path: { type: "string" } },
          required: ["path"]
        }
      }
    },
    {
      type: "function",
      function: {
        name: "write_workspace_file",
        description: "Write a UTF-8 file strictly inside write_scope relative to the worktree.",
        parameters: {
          type: "object",
          properties: { path: { type: "string" }, content: { type: "string" } },
          required: ["path", "content"]
        }
      }
    }
  ];
  for (const name of [...MCP_TOOL_NAMES].sort()) {
    specs.push({
      type: "function",
      function: {
        name,
        description: `AI Team collaboration MCP tool \`${name}\`.`,
        parameters: { type: "object", additionalProperties: true }
      }
    });
  }
  return specs;
}
var OpenAICompatibleAdapter = class {
  slot;
  mcpCaller;
  maxSteps;
  fetchImpl;
  sourceEnv;
  cancelFlags = /* @__PURE__ */ new Map();
  constructor(options) {
    this.slot = options.slot;
    this.mcpCaller = options.mcpCaller;
    this.maxSteps = options.maxSteps ?? 16;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.sourceEnv = options.sourceEnv ?? process.env;
  }
  get capabilities() {
    return {
      supportsResume: false,
      supportsMcpInjection: true,
      supportsPermissionHook: true,
      reportsUsage: true,
      supportsSandbox: false
    };
  }
  resolveApiKey() {
    const ref = this.slot.api_key_ref;
    if (ref.startsWith("env:")) {
      const varName = ref.slice("env:".length);
      const val = this.sourceEnv[varName];
      if (val) return val;
      const host = new URL(this.slot.base_url).hostname.toLowerCase();
      if (host === "127.0.0.1" || host === "localhost" || host === "::1") {
        return "local-no-key";
      }
      throw new Error(`Env var "${varName}" is not set for slot "${this.slot.slot_id}"`);
    }
    throw new Error(`Unsupported SecretRef scheme for runtime resolution: "${ref}"`);
  }
  execWorkspaceTool(name, args, worktree, policy) {
    const rel = normalizePosixRelpath(String(args.path ?? ""));
    const wtResolved = path6.resolve(worktree);
    const target = path6.resolve(wtResolved, rel);
    if (!target.startsWith(wtResolved + path6.sep) && target !== wtResolved) {
      throw new Error(`Path escapes worktree: ${rel}`);
    }
    if (name === "read_workspace_file") {
      const content = fs5.readFileSync(target, "utf8");
      return {
        resultText: content,
        event: { kind: "tool_call", summary: `read ${rel}`, data: { tool: name, path: rel }, tokens: 0, costUsd: 0 }
      };
    }
    const inScope = policy.writeScope.some((pat) => matchesScopePattern(rel, pat));
    const isFrozen = policy.frozenPaths.some((pat) => matchesScopePattern(rel, pat));
    if (!inScope || isFrozen) {
      throw new Error(`Write denied outside write_scope or frozen path: ${rel}`);
    }
    fs5.mkdirSync(path6.dirname(target), { recursive: true });
    fs5.writeFileSync(target, String(args.content ?? ""), "utf8");
    return {
      resultText: JSON.stringify({ ok: true, path: rel }),
      event: { kind: "file_edit", summary: `write ${rel}`, data: { path: rel }, tokens: 0, costUsd: 0 }
    };
  }
  async *startTurn(ctx, worktree, _mcpEndpoint, policy) {
    const cancelFlag = { value: false };
    this.cancelFlags.set(ctx.turnToken, cancelFlag);
    let apiKey;
    try {
      apiKey = this.resolveApiKey();
    } catch (err) {
      this.cancelFlags.delete(ctx.turnToken);
      yield { kind: "error", summary: redactText(String(err)), data: {}, tokens: 0, costUsd: 0 };
      return;
    }
    const messages = [
      {
        role: "system",
        content: "You are an isolated engineering team agent. Use workspace file tools and MCP collaboration tools strictly within your write_scope."
      },
      { role: "user", content: renderWakeupPrompt(ctx, false) }
    ];
    const tools = buildToolSpecs();
    const endpoint = `${this.slot.base_url.replace(/\/+$/, "")}/chat/completions`;
    const headers = {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    };
    try {
      for (let step = 0; step < this.maxSteps; step += 1) {
        if (cancelFlag.value) {
          yield { kind: "error", summary: "Turn cancelled", data: {}, tokens: 0, costUsd: 0 };
          return;
        }
        const resp = await this.fetchImpl(endpoint, {
          method: "POST",
          headers,
          body: JSON.stringify({
            model: this.slot.model,
            messages,
            tools,
            tool_choice: "auto"
          })
        });
        if (!resp.ok) {
          const text = await resp.text();
          yield {
            kind: "error",
            summary: redactText(`API HTTP ${resp.status}: ${text.slice(0, 200)}`),
            data: {},
            tokens: 0,
            costUsd: 0
          };
          return;
        }
        const data = await resp.json();
        const usage = data.usage;
        if (usage && typeof usage === "object") {
          const total = Number(usage.total_tokens ?? 0);
          yield { kind: "usage", summary: "API usage", data: {}, tokens: total, costUsd: 0 };
        }
        const choices = Array.isArray(data.choices) ? data.choices : [];
        const msg = choices[0]?.message ?? {};
        messages.push(msg);
        if (typeof msg.content === "string" && msg.content.trim()) {
          yield {
            kind: "thought",
            summary: redactText(msg.content.slice(0, 240)),
            data: {},
            tokens: 0,
            costUsd: 0
          };
        }
        const toolCalls = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];
        if (toolCalls.length === 0) {
          yield { kind: "done", summary: "OpenAI-compatible turn completed", data: {}, tokens: 0, costUsd: 0 };
          return;
        }
        let shouldExit = false;
        for (const tc of toolCalls) {
          const tcId = String(tc.id ?? "");
          const fn = tc.function ?? {};
          const fnName = String(fn.name ?? "");
          const rawArgs = fn.arguments ?? "{}";
          const parsedArgs = typeof rawArgs === "string" ? JSON.parse(rawArgs || "{}") : rawArgs;
          let resultText;
          if (fnName === "read_workspace_file" || fnName === "write_workspace_file") {
            try {
              const out = this.execWorkspaceTool(fnName, parsedArgs, worktree, policy);
              resultText = out.resultText;
              yield out.event;
            } catch (err) {
              resultText = JSON.stringify({ ok: false, error: String(err) });
              yield { kind: "tool_call", summary: `${fnName} denied`, data: { tool: fnName }, tokens: 0, costUsd: 0 };
            }
          } else if (MCP_TOOL_NAMES.has(fnName)) {
            const mcpResp = await this.mcpCaller.callTool(ctx.turnToken, fnName, parsedArgs);
            resultText = JSON.stringify(mcpResp);
            yield {
              kind: "tool_call",
              summary: `${fnName} -> ${mcpResp.code}`,
              data: { tool: fnName, code: mcpResp.code },
              tokens: 0,
              costUsd: 0
            };
            if (mcpResp.directive === "EXIT_TURN") {
              shouldExit = true;
            }
          } else {
            resultText = JSON.stringify({ ok: false, error: `Unknown tool: ${fnName}` });
          }
          messages.push({ role: "tool", tool_call_id: tcId, content: resultText });
        }
        if (shouldExit) {
          yield { kind: "done", summary: "Exited cleanly after EXIT_TURN", data: {}, tokens: 0, costUsd: 0 };
          return;
        }
      }
      yield { kind: "done", summary: "Reached maxSteps limit", data: {}, tokens: 0, costUsd: 0 };
    } finally {
      this.cancelFlags.delete(ctx.turnToken);
    }
  }
  async cancel(runToken) {
    const flag = this.cancelFlags.get(runToken);
    if (flag) flag.value = true;
  }
  async healthcheck() {
    try {
      this.resolveApiKey();
      return true;
    } catch {
      return false;
    }
  }
};

// ts/src/adapters/router.ts
function parseDynamicSlotId(slotId) {
  const colonIdx = slotId.indexOf(":");
  if (colonIdx <= 0) return null;
  const rawPrefix = slotId.slice(0, colonIdx).trim();
  const rest = slotId.slice(colonIdx + 1).trim();
  const slashIdx = rest.indexOf("/");
  if (slashIdx <= 0) return null;
  const providerId = rest.slice(0, slashIdx).trim();
  const modelId = rest.slice(slashIdx + 1).trim();
  if (!rawPrefix || !providerId || !modelId) return null;
  const prefixMap = {
    dsh: "deepseek_harness",
    deepseek_harness: "deepseek_harness",
    openai: "openai_compatible",
    openai_compatible: "openai_compatible",
    claude: "claude_code",
    claude_code: "claude_code",
    codex: "codex_cli",
    codex_cli: "codex_cli"
  };
  const platform = prefixMap[rawPrefix];
  if (!platform) return null;
  return { platform, providerId, modelId };
}
function buildAdapterForSlot(slot, mcpCaller) {
  if (slot.kind === "mock") {
    return new MockAdapter({ mcpCaller });
  }
  if (slot.kind === "harness_cli") {
    if (slot.harness_type === "deepseek_harness") {
      return new DeepSeekHarnessAdapter(slot);
    }
    if (slot.harness_type === "codex_cli") {
      if (slot.extra_args.includes("--use-exec")) {
        return new CodexCliAdapter(slot);
      }
      return new CodexAppServerAdapter(slot);
    }
    throw new Error(`Unsupported harness_type: ${slot.harness_type}`);
  }
  if (slot.kind === "openai_compatible") {
    return new OpenAICompatibleAdapter({ slot, mcpCaller });
  }
  throw new Error(`Unknown slot kind`);
}
var AdapterRouter = class {
  adapters;
  agentSlotMap;
  defaultSlotId;
  tokenToAdapter = /* @__PURE__ */ new Map();
  constructor(options) {
    this.adapters = options.adaptersBySlot instanceof Map ? new Map(options.adaptersBySlot) : new Map(Object.entries(options.adaptersBySlot));
    this.agentSlotMap = options.agentSlotMap instanceof Map ? new Map(options.agentSlotMap) : new Map(Object.entries(options.agentSlotMap));
    this.defaultSlotId = options.defaultSlotId ?? "default-mock";
  }
  registerAgentSlot(agentId, slotId, adapter) {
    this.agentSlotMap.set(agentId, slotId);
    if (adapter && !this.adapters.has(slotId)) {
      this.adapters.set(slotId, adapter);
    }
  }
  resolveAdapter(agentId) {
    const slotId = this.agentSlotMap.get(agentId) ?? this.defaultSlotId;
    const adapter = this.adapters.get(slotId) ?? this.adapters.get(this.defaultSlotId);
    if (!adapter) {
      throw new Error(`No HarnessAdapter registered for agent=${agentId}, slot=${slotId}`);
    }
    return adapter;
  }
  get capabilities() {
    const caps = [...this.adapters.values()].map((a) => a.capabilities);
    return {
      supportsResume: caps.some((c) => c.supportsResume),
      supportsMcpInjection: caps.length === 0 ? true : caps.every((c) => c.supportsMcpInjection),
      supportsPermissionHook: caps.some((c) => c.supportsPermissionHook),
      reportsUsage: caps.some((c) => c.reportsUsage),
      supportsSandbox: caps.some((c) => c.supportsSandbox)
    };
  }
  async *startTurn(ctx, worktree, mcpEndpoint, policy) {
    const adapter = this.resolveAdapter(ctx.agentId);
    this.tokenToAdapter.set(ctx.turnToken, adapter);
    try {
      for await (const ev of adapter.startTurn(ctx, worktree, mcpEndpoint, policy)) {
        yield ev;
      }
    } finally {
      this.tokenToAdapter.delete(ctx.turnToken);
    }
  }
  async cancel(runToken) {
    const adapter = this.tokenToAdapter.get(runToken);
    if (adapter) {
      await adapter.cancel(runToken);
    }
  }
  async steerTurn(runId, agentId, guidance) {
    const adapter = this.resolveAdapter(agentId);
    if (typeof adapter.steerTurn === "function") {
      return adapter.steerTurn(runId, agentId, guidance);
    }
    return false;
  }
  async dispose() {
    const unique = new Set(this.adapters.values());
    for (const adapter of unique) {
      if (typeof adapter.dispose === "function") {
        await adapter.dispose();
      }
    }
  }
  async healthcheck() {
    for (const adapter of this.adapters.values()) {
      if (!await adapter.healthcheck()) return false;
    }
    return true;
  }
};

// ts/src/runtime/config-store.ts
import fs10 from "node:fs";
import os3 from "node:os";
import path11 from "node:path";

// ts/src/git-plane/recovery.ts
import fs9 from "node:fs";
import path10 from "node:path";

// ts/src/git-plane/repo-hygiene.ts
import fs6 from "node:fs";
import path7 from "node:path";

// ts/src/git-plane/runner.ts
import { spawn as spawn4 } from "node:child_process";
var GitRunner = class {
  defaultTimeoutSeconds;
  gitExecutable;
  committerName;
  committerEmail;
  constructor(config = {}) {
    this.defaultTimeoutSeconds = config.defaultTimeoutSeconds ?? 60;
    this.gitExecutable = config.gitExecutable ?? "git";
    this.committerName = config.committerName ?? "AI Team Runtime";
    this.committerEmail = config.committerEmail ?? "ai-team@local.invalid";
  }
  /** Run `git` with argument array (`shell: false`), explicit `cwd`, and `timeout`. */
  async run(args, options) {
    const prefix = ["-c", "core.quotepath=false", "-c", "safe.directory=*"];
    if (options.withIdentity) {
      prefix.push(
        "-c",
        `user.name=${this.committerName}`,
        "-c",
        `user.email=${this.committerEmail}`
      );
    }
    const fullArgs = [...prefix, ...args];
    const timeoutMs = (options.timeoutSeconds ?? this.defaultTimeoutSeconds) * 1e3;
    const check = options.check ?? true;
    return new Promise((resolve, reject) => {
      const child = spawn4(this.gitExecutable, fullArgs, {
        cwd: options.cwd,
        shell: false,
        windowsHide: true,
        stdio: [options.stdinBytes ? "pipe" : "ignore", "pipe", "pipe"]
      });
      const stdoutChunks = [];
      const stderrChunks = [];
      let timedOut = false;
      let settled = false;
      const timer = setTimeout(() => {
        timedOut = true;
        child.kill();
      }, timeoutMs);
      child.stdout?.on("data", (chunk) => stdoutChunks.push(chunk));
      child.stderr?.on("data", (chunk) => stderrChunks.push(chunk));
      child.on("error", (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(new GitCommandError(`Failed to spawn git: ${err.message}`, -1, err.message));
      });
      child.on("close", (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const stdout = Buffer.concat(stdoutChunks).toString("utf8");
        const stderr = Buffer.concat(stderrChunks).toString("utf8");
        const exitCode = code ?? -1;
        if (timedOut) {
          reject(
            new GitCommandError(
              `git ${args.join(" ")} timed out after ${timeoutMs / 1e3}s`,
              -1,
              stderr
            )
          );
          return;
        }
        if (check && exitCode !== 0) {
          reject(
            new GitCommandError(
              `git ${args.join(" ")} failed (exit ${exitCode}): ${stderr.trim() || stdout.trim()}`,
              exitCode,
              stderr
            )
          );
          return;
        }
        resolve({ exitCode, stdout, stderr });
      });
      if (options.stdinBytes && child.stdin) {
        child.stdin.on("error", () => {
        });
        child.stdin.end(options.stdinBytes);
      }
    });
  }
  async revParse(cwd, rev) {
    const res = await this.run(["rev-parse", "--verify", rev], { cwd });
    return res.stdout.trim();
  }
  async isAncestor(cwd, ancestor, descendant) {
    const res = await this.run(["merge-base", "--is-ancestor", ancestor, descendant], {
      cwd,
      check: false
    });
    return res.exitCode === 0;
  }
};

// ts/src/git-plane/repo-hygiene.ts
var RUNTIME_DIR_NAME = ".ai_team";
var EXCLUDE_ENTRY = ".ai_team/";
async function ensureRuntimeExcluded(repoRoot, runner = new GitRunner()) {
  const res = await runner.run(["rev-parse", "--git-common-dir"], { cwd: repoRoot });
  const rawGitDir = res.stdout.trim();
  const gitDir = path7.isAbsolute(rawGitDir) ? rawGitDir : path7.resolve(repoRoot, rawGitDir);
  const excludePath = path7.join(gitDir, "info", "exclude");
  fs6.mkdirSync(path7.dirname(excludePath), { recursive: true });
  const existing = fs6.existsSync(excludePath) ? fs6.readFileSync(excludePath, "utf8") : "";
  const lines = existing.split(/\r?\n/).map((line) => line.trim());
  if (!lines.includes(EXCLUDE_ENTRY) && !lines.includes(RUNTIME_DIR_NAME)) {
    const prefix = !existing || existing.endsWith("\n") ? "" : "\n";
    fs6.appendFileSync(excludePath, `${prefix}${EXCLUDE_ENTRY}
`, "utf8");
  }
  return excludePath;
}
async function ensureIntegrationBranch(repoRoot, integrationBranch = "team/integration", runner = new GitRunner()) {
  const branchRes = await runner.run(["rev-parse", "--abbrev-ref", "HEAD"], { cwd: repoRoot });
  const sourceBranch = branchRes.stdout.trim();
  const sourceHeadSha = await runner.revParse(repoRoot, "HEAD");
  const refName = `refs/heads/${integrationBranch}`;
  const existing = await runner.run(["rev-parse", "--verify", refName], {
    cwd: repoRoot,
    check: false
  });
  let integrationSha;
  if (existing.exitCode === 0) {
    integrationSha = existing.stdout.trim();
  } else {
    await runner.run(["branch", integrationBranch, sourceHeadSha], { cwd: repoRoot });
    integrationSha = sourceHeadSha;
  }
  return { sourceBranch, sourceHeadSha, integrationSha };
}

// ts/src/git-plane/scope-guard.ts
import fs7 from "node:fs";
import path8 from "node:path";
var ScopeGuard = class {
  runner;
  constructor(runner = new GitRunner()) {
    this.runner = runner;
  }
  /** Collect union of tracked diffs and untracked files, normalized & cache-filtered. */
  async collectChangedFiles(wtPath, baseSha) {
    const diffRes = await this.runner.run(["diff", "--name-only", baseSha], { cwd: wtPath });
    const untrackedRes = await this.runner.run(["ls-files", "--others", "--exclude-standard"], {
      cwd: wtPath
    });
    const found = /* @__PURE__ */ new Set();
    for (const output of [diffRes.stdout, untrackedRes.stdout]) {
      for (const line of output.split(/\r?\n/)) {
        if (!line.trim()) continue;
        const norm = normalizePosixRelpath(line);
        if (!isIgnoredControlPath(norm)) {
          found.add(norm);
        }
      }
    }
    return [...found].sort();
  }
  /** Write a redacted diff + untracked summary under `.ai_team/recovery_snapshots/`. */
  async exportSnapshot(input) {
    const diffRes = await this.runner.run(["diff", input.baseSha], {
      cwd: input.wtPath,
      check: false
    });
    const untrackedRes = await this.runner.run(["ls-files", "--others", "--exclude-standard"], {
      cwd: input.wtPath,
      check: false
    });
    const untrackedFiles = untrackedRes.stdout.split(/\r?\n/).filter((line) => line.trim().length > 0 && !isIgnoredControlPath(line)).map((line) => normalizePosixRelpath(line));
    const ts = (/* @__PURE__ */ new Date()).toISOString().replace(/[-:.]/g, "");
    const snapDir = path8.join(input.repoRoot, RUNTIME_DIR_NAME, "recovery_snapshots");
    const snapPath = path8.resolve(snapDir, `${ts}_${input.agentId}_${input.reason}.patch`);
    const headerLines = [
      `# Recovery Snapshot (${input.reason})`,
      `# agent_id: ${input.agentId}`,
      `# base_sha: ${input.baseSha}`,
      `# out_of_scope: ${(input.outOfScope ?? []).join(", ")}`,
      `# untracked_files: ${untrackedFiles.join(", ")}`,
      ""
    ];
    const body = redactText(`${headerLines.join("\n")}${diffRes.stdout}`);
    fs7.mkdirSync(snapDir, { recursive: true });
    fs7.writeFileSync(snapPath, body, "utf8");
    return snapPath;
  }
  /** Hard-reset and clean an agent worktree back to `targetSha`. */
  async rollbackWorktree(wtPath, targetSha) {
    await this.runner.run(["reset", "--hard", targetSha], { cwd: wtPath });
    await this.runner.run(["clean", "-fd"], { cwd: wtPath });
  }
  /** Physically audit worktree modifications against scope; snapshot and rollback on violation. */
  async auditAndEnforce(input) {
    const changed = await this.collectChangedFiles(input.wtPath, input.baseSha);
    const frozenPaths = input.frozenPaths ?? [];
    const violations = [];
    for (const relPath of changed) {
      const inScope = input.writeScope.some((pat) => matchesScopePattern(relPath, pat));
      const isFrozen = frozenPaths.some((pat) => matchesScopePattern(relPath, pat));
      if (!inScope || isFrozen) {
        violations.push(relPath);
      }
    }
    if (violations.length === 0) {
      return {
        ok: true,
        changedFiles: changed,
        outOfScope: [],
        snapshotPath: null,
        resetToSha: null
      };
    }
    const snapPath = await this.exportSnapshot({
      repoRoot: input.repoRoot,
      wtPath: input.wtPath,
      agentId: input.agentId,
      baseSha: input.baseSha,
      reason: "scope_violation",
      outOfScope: violations
    });
    await this.rollbackWorktree(input.wtPath, input.lastGreenSha);
    return {
      ok: false,
      changedFiles: changed,
      outOfScope: violations,
      snapshotPath: snapPath,
      resetToSha: input.lastGreenSha
    };
  }
  /** Audit changes physically, then commit in-scope changes and return new HEAD SHA. */
  async commitVerifiedChanges(input) {
    const check = await this.auditAndEnforce(input);
    if (!check.ok) {
      return { check, newSha: null };
    }
    if (check.changedFiles.length === 0) {
      const headSha = await this.runner.revParse(input.wtPath, "HEAD");
      return { check, newSha: headSha };
    }
    await this.runner.run(["add", "--", ...check.changedFiles], { cwd: input.wtPath });
    const status = await this.runner.run(["status", "--porcelain"], { cwd: input.wtPath });
    if (status.stdout.trim().length > 0) {
      await this.runner.run(["commit", "-m", input.commitMessage], {
        cwd: input.wtPath,
        withIdentity: true
      });
    }
    const newSha = await this.runner.revParse(input.wtPath, "HEAD");
    return { check, newSha };
  }
};

// ts/src/git-plane/worktree.ts
import fs8 from "node:fs";
import path9 from "node:path";
var DEFAULT_SHARED_READONLY = [
  "AGENTS.md",
  "pyproject.toml",
  "package.json",
  "tsconfig.json",
  ".ai_team/plan.md"
];
var DEFAULT_HIDDEN_TEST_DIRS = ["tests", "__tests__"];
function normalizeFsPath(p) {
  const resolved = path9.resolve(p);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}
function removeDirRecursive(targetDir) {
  if (!fs8.existsSync(targetDir)) {
    return;
  }
  fs8.rmSync(targetDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
}
var WorktreeManager = class {
  runner;
  constructor(runner = new GitRunner()) {
    this.runner = runner;
  }
  buildSparsePatterns(writeScope, contractPaths, sharedReadonly = DEFAULT_SHARED_READONLY) {
    const seen = /* @__PURE__ */ new Set();
    const patterns = [];
    for (const raw of [...writeScope, ...contractPaths, ...sharedReadonly]) {
      const pat = toSparsePattern(raw);
      if (!seen.has(pat)) {
        seen.add(pat);
        patterns.push(pat);
      }
    }
    if (patterns.length === 0) {
      throw new GitPlaneError("Sparse-checkout pattern list cannot be empty");
    }
    return patterns;
  }
  /**
   * Create an isolated agent worktree:
   * - `write_guard` (default): full source tree visible for seamless compilation/LSP;
   *   optionally hides `tests/` directories via non-cone sparse negation so devs cannot overfit tests.
   * - `strict_sparse`: mandatory 4-step sparse-checkout exposing only writeScope + contracts + sharedReadonly.
   */
  async createAgentWorktree(repoRoot, options) {
    const wtPath = path9.resolve(repoRoot, RUNTIME_DIR_NAME, "worktrees", options.agentId);
    const branchName = `team/agent-${options.agentId}`;
    fs8.mkdirSync(path9.dirname(wtPath), { recursive: true });
    const mode = options.isolationMode ?? "write_guard";
    const hideTests = options.hideTests ?? false;
    if (mode === "strict_sparse") {
      const patterns = this.buildSparsePatterns(
        options.writeScope,
        options.contractPaths ?? [],
        options.sharedReadonly ?? DEFAULT_SHARED_READONLY
      );
      await this.runner.run(
        ["worktree", "add", "--no-checkout", "-b", branchName, wtPath, options.integrationSha],
        { cwd: repoRoot }
      );
      await this.runner.run(["sparse-checkout", "init", "--no-cone"], { cwd: wtPath });
      await this.runner.run(["sparse-checkout", "set", "--", ...patterns], { cwd: wtPath });
      await this.runner.run(["checkout"], { cwd: wtPath });
      return { worktreePath: wtPath, branchName };
    }
    if (hideTests) {
      const hiddenDirs = options.hiddenTestDirs ?? DEFAULT_HIDDEN_TEST_DIRS;
      const patterns = ["/*", ...hiddenDirs.map((dir) => `!/${dir.replace(/^\/+|\/+$/g, "")}/`)];
      await this.runner.run(
        ["worktree", "add", "--no-checkout", "-b", branchName, wtPath, options.integrationSha],
        { cwd: repoRoot }
      );
      await this.runner.run(["sparse-checkout", "init", "--no-cone"], { cwd: wtPath });
      await this.runner.run(["sparse-checkout", "set", "--", ...patterns], { cwd: wtPath });
      await this.runner.run(["checkout"], { cwd: wtPath });
      return { worktreePath: wtPath, branchName };
    }
    await this.runner.run(
      ["worktree", "add", "-b", branchName, wtPath, options.integrationSha],
      { cwd: repoRoot }
    );
    return { worktreePath: wtPath, branchName };
  }
  async syncWorktreeToIntegration(wtPath, integrationSha) {
    const mergeRes = await this.runner.run(["merge", "--no-edit", integrationSha], {
      cwd: wtPath,
      check: false,
      withIdentity: true
    });
    if (mergeRes.exitCode === 0) {
      return { syncedCleanly: true, conflictFiles: [] };
    }
    const conflictRes = await this.runner.run(["diff", "--name-only", "--diff-filter=U"], {
      cwd: wtPath,
      check: false
    });
    const conflicts = conflictRes.stdout.split(/\r?\n/).filter((line) => line.trim().length > 0).map((line) => normalizePosixRelpath(line));
    return { syncedCleanly: false, conflictFiles: conflicts };
  }
  /** Create a detached FULL-tree shadow worktree under `.ai_team/shadow/<shadowId>`. */
  async createShadowWorktree(repoRoot, shadowId, targetSha) {
    const shadowPath = path9.resolve(repoRoot, RUNTIME_DIR_NAME, "shadow", shadowId);
    fs8.mkdirSync(path9.dirname(shadowPath), { recursive: true });
    await this.runner.run(["worktree", "add", "--detach", shadowPath, targetSha], {
      cwd: repoRoot
    });
    return shadowPath;
  }
  async removeWorktree(repoRoot, wtPath) {
    const res = await this.runner.run(["worktree", "remove", "--force", wtPath], {
      cwd: repoRoot,
      check: false
    });
    if (res.exitCode !== 0 && fs8.existsSync(wtPath)) {
      removeDirRecursive(wtPath);
    }
    await this.runner.run(["worktree", "prune"], { cwd: repoRoot, check: false });
  }
  async listWorktrees(repoRoot) {
    const res = await this.runner.run(["worktree", "list", "--porcelain"], { cwd: repoRoot });
    const entries = [];
    let current = {};
    const flush = () => {
      if (current.path !== void 0) {
        entries.push({
          path: current.path,
          headSha: current.headSha ?? null,
          branch: current.branch ?? null,
          detached: Boolean(current.detached),
          prunable: Boolean(current.prunable)
        });
      }
    };
    for (const rawLine of res.stdout.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) {
        flush();
        current = {};
        continue;
      }
      if (line.startsWith("worktree ")) {
        flush();
        current = { path: line.slice("worktree ".length).trim() };
      } else if (line.startsWith("HEAD ")) {
        current.headSha = line.slice("HEAD ".length).trim();
      } else if (line.startsWith("branch ")) {
        current.branch = line.slice("branch ".length).trim();
      } else if (line === "detached") {
        current.detached = true;
      } else if (line.startsWith("prunable")) {
        current.prunable = true;
      }
    }
    flush();
    return entries;
  }
  /** Project an agent's tracked diff and untracked files onto a full shadow worktree. */
  async applyWorktreeChanges(agentWtPath, baseSha, shadowWtPath) {
    const diffRes = await this.runner.run(["diff", "--binary", baseSha], { cwd: agentWtPath });
    const conflicts = [];
    if (diffRes.stdout.trim().length > 0) {
      const applyRes = await this.runner.run(["apply", "--whitespace=nowarn", "-"], {
        cwd: shadowWtPath,
        stdinBytes: Buffer.from(diffRes.stdout, "utf8"),
        check: false
      });
      if (applyRes.exitCode !== 0) {
        const namesRes = await this.runner.run(["diff", "--name-only", baseSha], {
          cwd: agentWtPath,
          check: false
        });
        for (const line of namesRes.stdout.split(/\r?\n/)) {
          if (line.trim()) {
            conflicts.push(normalizePosixRelpath(line));
          }
        }
        return { applied: false, conflictFiles: [...new Set(conflicts)].sort() };
      }
    }
    const untrackedRes = await this.runner.run(["ls-files", "--others", "--exclude-standard"], {
      cwd: agentWtPath
    });
    for (const raw of untrackedRes.stdout.split(/\r?\n/)) {
      if (!raw.trim()) continue;
      const rel = normalizePosixRelpath(raw);
      if (isIgnoredControlPath(rel)) continue;
      const src = path9.join(agentWtPath, rel);
      const dst = path9.join(shadowWtPath, rel);
      if (fs8.existsSync(dst)) {
        conflicts.push(rel);
        continue;
      }
      fs8.mkdirSync(path9.dirname(dst), { recursive: true });
      fs8.copyFileSync(src, dst);
    }
    if (conflicts.length > 0) {
      return { applied: false, conflictFiles: [...new Set(conflicts)].sort() };
    }
    return { applied: true, conflictFiles: [] };
  }
};

// ts/src/git-plane/recovery.ts
var CrashRecovery = class {
  repoRoot;
  store;
  lock;
  runner;
  worktrees;
  scopeGuard;
  constructor(options) {
    this.repoRoot = path10.resolve(options.repoRoot);
    this.store = options.store;
    this.lock = options.lock;
    this.runner = options.runner ?? options.worktrees?.runner ?? new GitRunner();
    this.worktrees = options.worktrees ?? new WorktreeManager(this.runner);
    this.scopeGuard = options.scopeGuard ?? new ScopeGuard(this.runner);
  }
  /** Execute all 6 deterministic crash recovery steps before serving traffic. */
  async reconcile(runId) {
    if (this.lock && !this.lock.isLocked) {
      this.lock.acquire();
    }
    const run = this.store.getRun(runId);
    const agents = this.store.listAgents(runId);
    const registeredWts = await this.worktrees.listWorktrees(this.repoRoot);
    const knownAgentPaths = new Set(
      agents.filter((a) => a.worktreePath !== null).map((a) => normalizeFsPath(a.worktreePath))
    );
    const shadowRoot = path10.resolve(this.repoRoot, RUNTIME_DIR_NAME, "shadow");
    const worktreesRoot = path10.resolve(this.repoRoot, RUNTIME_DIR_NAME, "worktrees");
    const shadowRootNorm = normalizeFsPath(shadowRoot);
    const worktreesRootNorm = normalizeFsPath(worktreesRoot);
    const cleanedShadows = [];
    const cleanedOrphans = [];
    for (const wt of registeredWts) {
      const wtPath = path10.resolve(wt.path);
      const wtNorm = normalizeFsPath(wtPath);
      if (wtNorm.startsWith(`${shadowRootNorm}${path10.sep}`)) {
        await this.worktrees.removeWorktree(this.repoRoot, wtPath);
        cleanedShadows.push(wtPath);
      } else if (wtNorm.startsWith(`${worktreesRootNorm}${path10.sep}`) && !knownAgentPaths.has(wtNorm)) {
        await this.worktrees.removeWorktree(this.repoRoot, wtPath);
        cleanedOrphans.push(wtPath);
      }
    }
    if (fs9.existsSync(shadowRoot)) {
      for (const entry of fs9.readdirSync(shadowRoot, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          const child = path10.resolve(shadowRoot, entry.name);
          removeDirRecursive(child);
          cleanedShadows.push(child);
        }
      }
    }
    if (fs9.existsSync(worktreesRoot)) {
      for (const entry of fs9.readdirSync(worktreesRoot, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          const child = path10.resolve(worktreesRoot, entry.name);
          if (!knownAgentPaths.has(normalizeFsPath(child))) {
            removeDirRecursive(child);
            cleanedOrphans.push(child);
          }
        }
      }
    }
    await this.runner.run(["worktree", "prune"], { cwd: this.repoRoot, check: false });
    const integrationRef = `refs/heads/${run.integrationBranch}`;
    const inFlightMerges = this.store.listInFlightMerges(runId);
    const backfilledMergeIds = [];
    const requeuedMergeIds = [];
    for (const entry of inFlightMerges) {
      const alreadyMerged = await this.runner.isAncestor(
        this.repoRoot,
        entry.candidateSha,
        integrationRef
      );
      if (alreadyMerged) {
        const ticket = this.store.getTicket(entry.ticketId);
        const headSha = await this.runner.revParse(this.repoRoot, integrationRef);
        const parentRes = await this.runner.run(["rev-parse", "--verify", `${headSha}^1`], {
          cwd: this.repoRoot,
          check: false
        });
        const parentSha = parentRes.exitCode === 0 ? parentRes.stdout.trim() : null;
        let filesChanged = [];
        let diffStat = "";
        if (parentSha) {
          const fRes = await this.runner.run(["diff", "--name-only", parentSha, headSha], {
            cwd: this.repoRoot,
            check: false
          });
          filesChanged = [
            ...new Set(
              fRes.stdout.split(/\r?\n/).filter((line) => line.trim().length > 0).map((line) => normalizePosixRelpath(line))
            )
          ].sort();
          const sRes = await this.runner.run(["diff", "--stat", parentSha, headSha], {
            cwd: this.repoRoot,
            check: false
          });
          diffStat = sRes.stdout.trim();
        }
        this.store.completeMergeSuccess({
          queueId: entry.queueId,
          mergedSha: headSha,
          parentSha,
          summary: ticket.title,
          rationale: ticket.objective,
          moduleId: ticket.moduleId,
          filesChanged,
          diffStat,
          actor: "recovery"
        });
        backfilledMergeIds.push(entry.queueId);
      } else {
        this.store.requeueMerge(
          entry.queueId,
          "Recovered in-flight merge entry after crash",
          "recovery"
        );
        requeuedMergeIds.push(entry.queueId);
      }
    }
    const activeAgents = this.store.listAgentsWithActiveTurn(runId);
    const recoveredAgentIds = [];
    const snapshotPaths = [];
    for (const agent of activeAgents) {
      let snapStr = null;
      let resetSha = agent.lastGreenSha;
      if (agent.worktreePath !== null && fs9.existsSync(agent.worktreePath)) {
        const targetSha = resetSha ?? await this.runner.revParse(agent.worktreePath, "HEAD");
        resetSha = targetSha;
        const statusRes = await this.runner.run(["status", "--porcelain"], {
          cwd: agent.worktreePath,
          check: false
        });
        const headNow = await this.runner.revParse(agent.worktreePath, "HEAD");
        if (statusRes.stdout.trim().length > 0 || headNow !== targetSha) {
          snapStr = await this.scopeGuard.exportSnapshot({
            repoRoot: this.repoRoot,
            wtPath: agent.worktreePath,
            agentId: agent.agentId,
            baseSha: targetSha,
            reason: "crash_recovery"
          });
          snapshotPaths.push(snapStr);
          await this.scopeGuard.rollbackWorktree(agent.worktreePath, targetSha);
        }
      }
      this.store.reconcileAgentAfterCrash(agent.agentId, snapStr, resetSha, "recovery");
      recoveredAgentIds.push(agent.agentId);
    }
    const report = {
      runId,
      cleanedShadows: [...new Set(cleanedShadows)].sort(),
      cleanedOrphans: [...new Set(cleanedOrphans)].sort(),
      backfilledMergeIds,
      requeuedMergeIds,
      recoveredAgentIds,
      snapshotPaths
    };
    this.store.recordRecoveryCompleted(
      runId,
      {
        runId: report.runId,
        cleanedShadows: report.cleanedShadows,
        cleanedOrphans: report.cleanedOrphans,
        backfilledMergeIds: report.backfilledMergeIds,
        requeuedMergeIds: report.requeuedMergeIds,
        recoveredAgentIds: report.recoveredAgentIds,
        snapshotPaths: report.snapshotPaths
      },
      "recovery"
    );
    return report;
  }
};

// ts/src/git-plane/delivery.ts
async function isWorkingTreeClean(repoRoot, runner = new GitRunner()) {
  const res = await runner.run(["status", "--porcelain"], { cwd: repoRoot });
  return res.stdout.trim() === "";
}
async function getRevisionDiff(repoRoot, options) {
  const runner = options.runner ?? new GitRunner();
  const maxChars = options.maxChars ?? 12e3;
  const res = options.parentSha ? await runner.run(["diff", options.parentSha, options.gitSha], { cwd: repoRoot, check: false }) : await runner.run(["show", "--format=", "--stat", options.gitSha], {
    cwd: repoRoot,
    check: false
  });
  let text = redactText(res.stdout.trim());
  if (text.length > maxChars) {
    text = `${text.slice(0, maxChars)}
... (diff truncated)`;
  }
  return text;
}
async function deliverToTargetBranch(repoRoot, options) {
  const runner = options.runner ?? new GitRunner();
  const integrationBranch = options.integrationBranch ?? "team/integration";
  if (!await isWorkingTreeClean(repoRoot, runner)) {
    throw new GitPlaneError(
      "Target repository working tree is not clean; commit or stash changes before delivery."
    );
  }
  const branchRes = await runner.run(["rev-parse", "--abbrev-ref", "HEAD"], { cwd: repoRoot });
  const currentBranch = branchRes.stdout.trim();
  if (currentBranch !== options.targetBranch) {
    throw new GitPlaneError(
      `Current branch is "${currentBranch}", expected "${options.targetBranch}" for delivery.`
    );
  }
  const integrationRef = `refs/heads/${integrationBranch}`;
  await runner.run(
    [
      "merge",
      "--no-ff",
      integrationRef,
      "-m",
      `Deliver ${integrationBranch} into ${options.targetBranch}`
    ],
    { cwd: repoRoot, withIdentity: true }
  );
  return runner.revParse(repoRoot, "HEAD");
}

// ts/src/git-plane/merge-gate.ts
import { randomUUID as randomUUID2 } from "node:crypto";
var MergeGate = class {
  repoRoot;
  store;
  verifier;
  runner;
  worktrees;
  constructor(options) {
    this.repoRoot = options.repoRoot;
    this.store = options.store;
    this.verifier = options.verifier;
    this.runner = options.runner ?? options.worktrees?.runner ?? new GitRunner();
    this.worktrees = options.worktrees ?? new WorktreeManager(this.runner);
  }
  /** Claim and process the head queued merge entry, or return null if queue/lock idle. */
  async processNext(runId, options) {
    const entry = this.store.claimNextMerge(runId);
    if (entry === null) {
      return null;
    }
    const run = this.store.getRun(runId);
    if (entry.contractEpoch !== run.contractEpoch) {
      const reason = `Contract epoch stale: entry=${entry.contractEpoch}, run=${run.contractEpoch}`;
      this.store.markMergeStale(entry.queueId, reason);
      return {
        queueId: entry.queueId,
        ticketId: entry.ticketId,
        status: "stale",
        reason
      };
    }
    const ticket = this.store.getTicket(entry.ticketId);
    const integrationRef = `refs/heads/${run.integrationBranch}`;
    const expectedHead = await this.runner.revParse(this.repoRoot, integrationRef);
    const shadowId = `merge-${randomUUID2().replace(/-/g, "").slice(0, 12)}`;
    const mergeWt = await this.worktrees.createShadowWorktree(
      this.repoRoot,
      shadowId,
      expectedHead
    );
    try {
      const mergeRes = await this.runner.run(
        ["merge", "--no-ff", "--no-commit", entry.candidateSha],
        { cwd: mergeWt, check: false, withIdentity: true }
      );
      if (mergeRes.exitCode !== 0) {
        const errMsg = (mergeRes.stderr || mergeRes.stdout || "merge conflict").trim();
        this.store.markMergeRejected(entry.queueId, errMsg);
        return {
          queueId: entry.queueId,
          ticketId: entry.ticketId,
          status: "rejected",
          reason: "merge_conflict",
          logTail: errMsg
        };
      }
      const ver = await this.verifier.verifyInDirectory(mergeWt, options.verificationCommand, {
        testedAgainstRev: entry.basedOnRevId,
        testedAgainstSha: expectedHead,
        timeoutSeconds: options.timeoutSeconds ?? 120
      });
      if (!ver.passed) {
        const errMsg = ver.logTail || `Verification failed with exit code ${ver.exitCode}`;
        this.store.markMergeRejected(entry.queueId, errMsg);
        return {
          queueId: entry.queueId,
          ticketId: entry.ticketId,
          status: "rejected",
          reason: "verification_failed",
          logTail: ver.logTail
        };
      }
      this.store.markMergeMerging(entry.queueId);
      const mergeHeadCheck = await this.runner.run(["rev-parse", "--verify", "MERGE_HEAD"], {
        cwd: mergeWt,
        check: false
      });
      if (mergeHeadCheck.exitCode !== 0) {
        const reason = "Candidate commit contains no new changes relative to integration HEAD";
        this.store.markMergeRejected(entry.queueId, reason);
        return {
          queueId: entry.queueId,
          ticketId: entry.ticketId,
          status: "rejected",
          reason: "already_up_to_date",
          logTail: reason
        };
      }
      const commitMsg = `Merge ${entry.branchName} (${entry.ticketId}): ${ticket.title}`;
      await this.runner.run(["commit", "-m", commitMsg], {
        cwd: mergeWt,
        withIdentity: true
      });
      const mergedSha = await this.runner.revParse(mergeWt, "HEAD");
      if (options.beforeCasHook) {
        await options.beforeCasHook();
      }
      const casRes = await this.runner.run(
        ["update-ref", integrationRef, mergedSha, expectedHead],
        { cwd: this.repoRoot, check: false }
      );
      if (casRes.exitCode !== 0) {
        const reason = `CAS mismatch on ${integrationRef}: expected ${expectedHead}`;
        this.store.requeueMerge(entry.queueId, reason);
        return {
          queueId: entry.queueId,
          ticketId: entry.ticketId,
          status: "cas_conflict",
          reason
        };
      }
      const filesRes = await this.runner.run(["diff", "--name-only", expectedHead, mergedSha], {
        cwd: this.repoRoot
      });
      const filesChanged = [
        ...new Set(
          filesRes.stdout.split(/\r?\n/).filter((line) => line.trim().length > 0).map((line) => normalizePosixRelpath(line))
        )
      ].sort();
      const statRes = await this.runner.run(["diff", "--stat", expectedHead, mergedSha], {
        cwd: this.repoRoot
      });
      const fixedBugIds = ticket.kind === "bug" ? [ticket.ticketId] : [];
      const rev = this.store.completeMergeSuccess({
        queueId: entry.queueId,
        mergedSha,
        parentSha: expectedHead,
        summary: ticket.title,
        rationale: ticket.objective,
        moduleId: ticket.moduleId,
        fixedBugIds,
        filesChanged,
        diffStat: statRes.stdout.trim()
      });
      return {
        queueId: entry.queueId,
        ticketId: entry.ticketId,
        status: "merged",
        revId: rev.revId,
        mergedSha
      };
    } finally {
      await this.worktrees.removeWorktree(this.repoRoot, mergeWt);
    }
  }
};

// ts/src/runtime/config-store.ts
function deepMergeProfile(base, override) {
  const merged = { ...base };
  for (const [key, val] of Object.entries(override)) {
    if (key === "$schema") continue;
    if (val !== null && typeof val === "object" && !Array.isArray(val) && merged[key] !== null && typeof merged[key] === "object" && !Array.isArray(merged[key])) {
      merged[key] = {
        ...merged[key],
        ...val
      };
    } else {
      merged[key] = val;
    }
  }
  return merged;
}
var LayeredConfigStore = class {
  userConfigDir;
  constructor(userConfigDir) {
    this.userConfigDir = userConfigDir ? path11.resolve(userConfigDir) : path11.resolve(os3.homedir(), RUNTIME_DIR_NAME);
  }
  get globalConfigPath() {
    return path11.join(this.userConfigDir, "config.json");
  }
  profilePath(repoRoot) {
    return path11.join(path11.resolve(repoRoot), RUNTIME_DIR_NAME, "profile.json");
  }
  ensureMockSlot(slots) {
    const validated = slots.map((s) => ExecutorSlotSchema.parse(s));
    if (!validated.some((s) => s.slot_id === "default-mock")) {
      return [MockSlotSchema.parse({}), ...validated];
    }
    return validated;
  }
  loadGlobalConfig() {
    if (fs10.existsSync(this.globalConfigPath)) {
      const raw = JSON.parse(fs10.readFileSync(this.globalConfigPath, "utf8"));
      const parsed = GlobalConfigFileSchema.parse(raw);
      return { ...parsed, slots: this.ensureMockSlot(parsed.slots) };
    }
    return GlobalConfigFileSchema.parse({});
  }
  saveGlobalConfig(cfg) {
    const validated = GlobalConfigFileSchema.parse(cfg);
    const normalized = {
      ...validated,
      slots: this.ensureMockSlot(validated.slots)
    };
    fs10.mkdirSync(this.userConfigDir, { recursive: true });
    fs10.writeFileSync(this.globalConfigPath, `${JSON.stringify(normalized, null, 2)}
`, "utf8");
    return normalized;
  }
  loadProfile(repoRoot) {
    const globalProfile = this.loadGlobalConfig().profile;
    if (!repoRoot) return globalProfile;
    const projPath = this.profilePath(repoRoot);
    if (!fs10.existsSync(projPath)) return globalProfile;
    const raw = JSON.parse(fs10.readFileSync(projPath, "utf8"));
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      throw new Error(`Expected JSON object in ${projPath}`);
    }
    const merged = deepMergeProfile(
      globalProfile,
      raw
    );
    return TeamProfileSchema.parse(merged);
  }
  saveProfile(repoRoot, profile) {
    const validated = TeamProfileSchema.parse(profile);
    const projPath = this.profilePath(repoRoot);
    fs10.mkdirSync(path11.dirname(projPath), { recursive: true });
    fs10.writeFileSync(projPath, `${JSON.stringify(validated, null, 2)}
`, "utf8");
    return validated;
  }
  /** Apply a partial profile + optional custom OpenAI-compatible API slots patch to global or project config. */
  applyPatch(patch, options) {
    const current = this.loadGlobalConfig();
    const { custom_api_slots: rawApiSlots, ...profilePatch } = patch;
    let nextSlots = [...current.slots];
    if (Array.isArray(rawApiSlots)) {
      nextSlots = nextSlots.filter((s) => s.kind !== "openai_compatible");
      for (const item of rawApiSlots) {
        if (typeof item !== "object" || item === null) continue;
        const rec = item;
        nextSlots.push(
          ExecutorSlotSchema.parse({
            kind: "openai_compatible",
            slot_id: rec.slot_id,
            base_url: rec.base_url,
            model: rec.model,
            api_key_ref: rec.api_key_ref
          })
        );
      }
    }
    const scope = options?.scope ?? "global";
    if (scope === "project" && options?.repoRoot) {
      const mergedProfile = TeamProfileSchema.parse(
        deepMergeProfile(
          this.loadProfile(options.repoRoot),
          profilePatch
        )
      );
      this.saveProfile(options.repoRoot, mergedProfile);
      return this.saveGlobalConfig({ ...current, slots: nextSlots });
    }
    const mergedGlobal = TeamProfileSchema.parse(
      deepMergeProfile(current.profile, profilePatch)
    );
    return this.saveGlobalConfig({ ...current, profile: mergedGlobal, slots: nextSlots });
  }
  buildFrozenSnapshot(repoRoot) {
    const profile = this.loadProfile(repoRoot);
    const slots = this.loadGlobalConfig().slots;
    const snapshotJson = redactText(JSON.stringify({ profile, slots }));
    return { profile, slots, snapshotJson };
  }
};

// ts/src/runtime/host-inventory.ts
import fs11 from "node:fs";
import os4 from "node:os";
import path12 from "node:path";
function parseSkillFrontmatter(raw) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw);
  if (!match?.[1]) return {};
  const fm = match[1];
  const nameMatch = /^\s*name:\s*["']?([^"'\r\n]+)["']?/m.exec(fm);
  const descMatch = /^\s*description:\s*["']?([^"'\r\n]+)["']?/m.exec(fm);
  return {
    name: nameMatch?.[1]?.trim(),
    description: descMatch?.[1]?.trim()
  };
}
function scanSkillsDir(dir, source, out) {
  if (!fs11.existsSync(dir)) return;
  let entries;
  try {
    entries = fs11.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const full = path12.join(dir, entry.name);
    let skillFile = null;
    let fallbackId = entry.name;
    if (entry.isDirectory()) {
      const candidate = path12.join(full, "SKILL.md");
      if (fs11.existsSync(candidate)) {
        skillFile = candidate;
      }
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) {
      skillFile = full;
      fallbackId = path12.parse(entry.name).name;
    }
    if (!skillFile) continue;
    try {
      const raw = fs11.readFileSync(skillFile, "utf8");
      const meta = parseSkillFrontmatter(raw);
      const id = (meta.name || fallbackId).trim();
      if (!id || out.has(id)) continue;
      out.set(id, {
        id,
        name: id,
        description: (meta.description ?? "").slice(0, 180),
        path: entry.isDirectory() ? full : skillFile,
        source
      });
    } catch {
    }
  }
}
function scanDshCordisPatchMcps(patchPath, out) {
  if (!fs11.existsSync(patchPath)) return;
  let text;
  try {
    text = fs11.readFileSync(patchPath, "utf8");
  } catch {
    return;
  }
  const clientRegex = /dsh-mcp-client[\s\S]*?(?=\r?\n-\s+(?:id:|insert:)|$)/g;
  for (const m of text.matchAll(clientRegex)) {
    const seg = m[0];
    const nameMatch = /serverName:\s*["']?([a-zA-Z0-9_.-]+)["']?/.exec(seg);
    const sid = nameMatch?.[1]?.trim();
    if (!sid || sid === "ai_team" || sid === "ai-team" || out.has(sid)) continue;
    const transportMatch = /transport:\s*["']?([a-zA-Z0-9_-]+)["']?/.exec(seg);
    const urlMatch = /url:\s*["']?([^\s"']+)["']?/.exec(seg);
    const cmdMatch = /command:\s*["']?([^\r\n"']+)["']?/.exec(seg);
    const isHttp = transportMatch?.[1]?.includes("http") || Boolean(urlMatch?.[1]);
    out.set(sid, {
      serverId: sid,
      transport: isHttp ? "streamable_http" : "stdio",
      command: cmdMatch?.[1]?.trim(),
      url: urlMatch?.[1]?.trim(),
      description: "DeepSeek Harness \u5DF2\u5B89\u88C5 MCP",
      source: "dsh"
    });
  }
  const mgrMatch = /servers:\s*\r?\n((?:[ \t]+.+\r?\n?)*)/.exec(text);
  if (mgrMatch?.[1]) {
    const lines = mgrMatch[1].split(/\r?\n/);
    let baseIndent = null;
    let currentId = null;
    let currentBuf = [];
    const flushServer = () => {
      if (!currentId || currentId === "ai_team" || currentId === "ai-team" || out.has(currentId)) {
        return;
      }
      const seg = currentBuf.join("\n");
      const transportMatch = /transport:\s*["']?([a-zA-Z0-9_-]+)["']?/.exec(seg);
      const urlMatch = /url:\s*["']?([^\s"']+)["']?/.exec(seg);
      const cmdMatch = /command:\s*["']?([^\r\n"']+)["']?/.exec(seg);
      const argsJsonMatch = /args:\s*(\[[^\r\n]+\])/.exec(seg);
      let args;
      if (argsJsonMatch?.[1]) {
        try {
          const parsed = JSON.parse(argsJsonMatch[1]);
          if (Array.isArray(parsed)) args = parsed.map(String);
        } catch {
        }
      }
      const isHttp = transportMatch?.[1]?.includes("http") || Boolean(urlMatch?.[1]);
      out.set(currentId, {
        serverId: currentId,
        transport: isHttp ? "streamable_http" : "stdio",
        command: cmdMatch?.[1]?.trim(),
        args,
        url: urlMatch?.[1]?.trim(),
        description: "DeepSeek Harness \u5DF2\u5B89\u88C5 MCP",
        source: "dsh"
      });
    };
    for (const line of lines) {
      if (!line.trim() || line.trim().startsWith("#")) continue;
      const indent = line.length - line.trimStart().length;
      if (baseIndent === null) baseIndent = indent;
      if (indent === baseIndent) {
        flushServer();
        const keyMatch = /^([a-zA-Z0-9_.-]+):\s*$/.exec(line.trim());
        currentId = keyMatch?.[1] ?? null;
        currentBuf = [];
      } else if (currentId) {
        currentBuf.push(line);
      }
    }
    flushServer();
  }
}
function scanClaudeJsonMcps(jsonPath, out) {
  if (!fs11.existsSync(jsonPath)) return;
  try {
    const raw = JSON.parse(fs11.readFileSync(jsonPath, "utf8"));
    const servers = raw.mcpServers;
    if (!servers || typeof servers !== "object") return;
    for (const [sid, cfg] of Object.entries(servers)) {
      if (!sid || sid === "ai_team" || sid === "ai-team" || out.has(sid)) continue;
      const rec = typeof cfg === "object" && cfg !== null ? cfg : {};
      const url = typeof rec.url === "string" ? rec.url : void 0;
      const command = typeof rec.command === "string" ? rec.command : void 0;
      const args = Array.isArray(rec.args) ? rec.args.map(String) : void 0;
      out.set(sid, {
        serverId: sid,
        transport: url ? "streamable_http" : "stdio",
        command,
        args,
        url,
        description: "Claude \u914D\u7F6E\u4E2D\u7684 MCP",
        source: "claude"
      });
    }
  } catch {
  }
}
function scanCodexTomlMcps(tomlPath, out) {
  if (!fs11.existsSync(tomlPath)) return;
  try {
    const text = fs11.readFileSync(tomlPath, "utf8");
    const sectionRe = /^\[mcp_servers\.([a-zA-Z0-9_-]+)\]\s*$/gm;
    const matches = [...text.matchAll(sectionRe)];
    const skipIds = /* @__PURE__ */ new Set(["ai_team", "ai-team", "harness-team", "node_repl", "cua_repl"]);
    for (let i = 0; i < matches.length; i += 1) {
      const m = matches[i];
      const sid = m[1];
      if (!sid || skipIds.has(sid) || out.has(sid)) continue;
      const start = (m.index ?? 0) + m[0].length;
      const nextHeader = text.slice(start).search(/^\[/m);
      const body = nextHeader >= 0 ? text.slice(start, start + nextHeader) : text.slice(start);
      if (/^\s*enabled\s*=\s*false\b/m.test(body)) continue;
      const urlMatch = /^\s*url\s*=\s*['"]([^'"]+)['"]/m.exec(body);
      const cmdMatch = /^\s*command\s*=\s*['"]([^'"]+)['"]/m.exec(body);
      const argsMatch = /^\s*args\s*=\s*\[([^\]]*)\]/m.exec(body);
      const args = argsMatch?.[1] ? [...argsMatch[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1]).filter(Boolean) : [];
      const isHttp = Boolean(urlMatch?.[1]);
      out.set(sid, {
        serverId: sid,
        transport: isHttp ? "streamable_http" : "stdio",
        command: cmdMatch?.[1]?.trim(),
        args,
        url: urlMatch?.[1]?.trim(),
        description: "Codex \u914D\u7F6E\u4E2D\u7684 MCP",
        source: "codex"
      });
    }
  } catch {
  }
}
function scanCodexPlugins(homeDir, out) {
  const codexDir = path12.join(homeDir, ".codex");
  const cfgPath = path12.join(codexDir, "config.toml");
  const enabledMap = /* @__PURE__ */ new Map();
  if (fs11.existsSync(cfgPath)) {
    try {
      const text = fs11.readFileSync(cfgPath, "utf8");
      const re = /^\[plugins\."([^"]+)"\]\s*\r?\n(?:[^[]*?)enabled\s*=\s*(true|false)/gm;
      for (const m of text.matchAll(re)) {
        if (m[1]) enabledMap.set(m[1], m[2] === "true");
      }
    } catch {
    }
  }
  const cacheRoot = path12.join(codexDir, "plugins", "cache");
  if (fs11.existsSync(cacheRoot)) {
    try {
      for (const mkt of fs11.readdirSync(cacheRoot, { withFileTypes: true })) {
        if (!mkt.isDirectory()) continue;
        const mktDir = path12.join(cacheRoot, mkt.name);
        for (const plug of fs11.readdirSync(mktDir, { withFileTypes: true })) {
          if (!plug.isDirectory() || plug.name === "harness-team") continue;
          const plugDir = path12.join(mktDir, plug.name);
          const pluginId = `${plug.name}@${mkt.name}`;
          let displayName = plug.name;
          let description = "";
          try {
            const versions = fs11.readdirSync(plugDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort().reverse();
            for (const ver of versions) {
              const manifestPath = path12.join(plugDir, ver, ".codex-plugin", "plugin.json");
              if (fs11.existsSync(manifestPath)) {
                const mf = JSON.parse(fs11.readFileSync(manifestPath, "utf8"));
                displayName = mf.interface?.displayName?.trim() || plug.name;
                description = (mf.interface?.shortDescription || mf.description || "").slice(0, 140);
                break;
              }
            }
          } catch {
          }
          out.set(pluginId, {
            pluginId,
            name: plug.name,
            displayName,
            description,
            enabled: enabledMap.get(pluginId) ?? true,
            source: "codex"
          });
        }
      }
    } catch {
    }
  }
  for (const [pid, en] of enabledMap.entries()) {
    if (pid.startsWith("harness-team@") || out.has(pid)) continue;
    const name = pid.split("@")[0] || pid;
    out.set(pid, {
      pluginId: pid,
      name,
      displayName: name,
      description: "Codex \u5DF2\u5B89\u88C5\u63D2\u4EF6",
      enabled: en,
      source: "codex"
    });
  }
}
function discoverHostInventory(options) {
  const homeDir = options?.homeDir ?? os4.homedir();
  const skills = /* @__PURE__ */ new Map();
  const mcpServers = /* @__PURE__ */ new Map();
  const plugins = /* @__PURE__ */ new Map();
  scanSkillsDir(path12.join(homeDir, ".dsh", "skills"), "dsh", skills);
  if (options?.repoRoot) {
    scanSkillsDir(path12.join(options.repoRoot, ".dsh", "skills"), "project", skills);
    scanSkillsDir(path12.join(options.repoRoot, ".agents", "skills"), "project", skills);
    scanSkillsDir(path12.join(options.repoRoot, "skills"), "project", skills);
  }
  scanSkillsDir(path12.join(homeDir, ".agents", "skills"), "agents", skills);
  scanSkillsDir(path12.join(homeDir, ".claude", "skills"), "claude", skills);
  scanSkillsDir(path12.join(homeDir, ".codex", "skills"), "codex", skills);
  for (const prof of ["desktop", "headless", "web"]) {
    scanDshCordisPatchMcps(
      path12.join(homeDir, ".dsh", "profiles", prof, "cordis.patch.yml"),
      mcpServers
    );
  }
  for (const srv of options?.registeredMcps ?? []) {
    if (mcpServers.has(srv.server_id)) continue;
    mcpServers.set(srv.server_id, {
      serverId: srv.server_id,
      transport: srv.transport,
      command: srv.command ?? void 0,
      args: srv.args,
      url: srv.url ?? void 0,
      description: srv.description || "AI Team \u81EA\u5B9A\u4E49 MCP",
      source: "ai_team_registry"
    });
  }
  scanClaudeJsonMcps(path12.join(homeDir, ".claude.json"), mcpServers);
  scanClaudeJsonMcps(path12.join(homeDir, ".claude", "settings.json"), mcpServers);
  scanCodexTomlMcps(path12.join(homeDir, ".codex", "config.toml"), mcpServers);
  scanCodexPlugins(homeDir, plugins);
  return {
    skills: [...skills.values()].sort((a, b) => a.name.localeCompare(b.name)),
    mcpServers: [...mcpServers.values()].sort((a, b) => a.serverId.localeCompare(b.serverId)),
    plugins: [...plugins.values()].sort((a, b) => a.displayName.localeCompare(b.displayName))
  };
}
function discoveredMcpToConfig(srv) {
  if (srv.transport === "stdio" && srv.command?.trim()) {
    return {
      server_id: srv.serverId,
      transport: "stdio",
      command: srv.command.trim(),
      args: [...srv.args ?? []],
      url: null,
      env_refs: {},
      header_refs: {},
      cwd: null,
      description: srv.description
    };
  }
  if (srv.transport === "streamable_http" && srv.url?.trim()) {
    return {
      server_id: srv.serverId,
      transport: "streamable_http",
      command: null,
      args: [],
      url: srv.url.trim(),
      env_refs: {},
      header_refs: {},
      cwd: null,
      description: srv.description
    };
  }
  return null;
}
function resolveHostAndRegistryMcps(requestedIds, registeredMcps, options) {
  const byId = new Map(
    registeredMcps.map((m) => [m.server_id, m])
  );
  const missing = requestedIds.filter((id) => !byId.has(id));
  if (missing.length > 0) {
    const inv = discoverHostInventory({
      homeDir: options?.homeDir,
      repoRoot: options?.repoRoot,
      registeredMcps
    });
    for (const disc of inv.mcpServers) {
      if (!byId.has(disc.serverId)) {
        const cfg = discoveredMcpToConfig(disc);
        if (cfg) byId.set(disc.serverId, cfg);
      }
    }
  }
  return requestedIds.map((id) => byId.get(id)).filter((m) => m !== void 0);
}

// ts/src/runtime/orchestrator.ts
import { randomUUID as randomUUID8 } from "node:crypto";
import fs17 from "node:fs";
import path20 from "node:path";

// ts/src/bus/bus-base.ts
import { randomUUID as randomUUID4 } from "node:crypto";
import fs12 from "node:fs";
import path14 from "node:path";

// ts/src/verifier/shadow-verifier.ts
import { spawn as spawn5 } from "node:child_process";
import { randomUUID as randomUUID3 } from "node:crypto";
import path13 from "node:path";
var MAX_LOG_TAIL_LINES = 40;
function parseCommand(command) {
  if (Array.isArray(command)) {
    const parts = command.map((p) => String(p));
    if (parts.length === 0 || !parts[0]?.trim()) {
      throw new VerificationError("Verification command must not be empty");
    }
    return parts;
  }
  const trimmed = command.trim();
  if (!trimmed) {
    throw new VerificationError("Verification command must not be empty");
  }
  const tokens = [];
  let current = "";
  let quote = null;
  let escape = false;
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (escape) {
      current += ch;
      escape = false;
      continue;
    }
    if (ch === "\\" && quote !== "'") {
      escape = true;
      continue;
    }
    if (quote !== null) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = "";
      }
      continue;
    }
    current += ch;
  }
  if (quote !== null) {
    throw new VerificationError("Unclosed quote in verification command");
  }
  if (current.length > 0) {
    tokens.push(current);
  }
  if (tokens.length === 0 || !tokens[0]?.trim()) {
    throw new VerificationError("Verification command must not be empty");
  }
  return tokens;
}
function sanitizeLog(rawOutput, shadowPath, maxLines = MAX_LOG_TAIL_LINES) {
  const resolved = path13.resolve(shadowPath);
  const posixResolved = resolved.replace(/\\/g, "/");
  let sanitized = rawOutput.split(resolved).join("<shadow>");
  sanitized = sanitized.split(posixResolved).join("<shadow>");
  sanitized = redactText(sanitized);
  const lines = sanitized.split(/\r?\n/);
  const tail = lines.length > maxLines ? lines.slice(-maxLines) : lines;
  return tail.join("\n").trim();
}
var ShadowVerifier = class {
  worktrees;
  constructor(worktrees = new WorktreeManager()) {
    this.worktrees = worktrees;
  }
  execCommand(argv, cwd, timeoutSeconds) {
    const [exe, ...args] = argv;
    if (!exe) {
      return Promise.reject(new VerificationError("Verification executable must not be empty"));
    }
    const spec = resolvePortableSpawn(exe, args);
    return new Promise((resolve, reject) => {
      const child = spawn5(spec.command, [...spec.args], {
        cwd,
        env: { ...process.env, ...spec.envOverlay },
        shell: false,
        windowsHide: true,
        windowsVerbatimArguments: spec.windowsVerbatimArguments,
        stdio: ["ignore", "pipe", "pipe"]
      });
      const chunks = [];
      let timedOut = false;
      let settled = false;
      const timer = setTimeout(() => {
        timedOut = true;
        child.kill();
      }, timeoutSeconds * 1e3);
      child.stdout?.on("data", (chunk) => chunks.push(chunk));
      child.stderr?.on("data", (chunk) => chunks.push(chunk));
      child.on("error", (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const code = err.code;
        if (code === "ENOENT") {
          reject(new VerificationError(`Verification executable not found: ${exe}`));
          return;
        }
        reject(new VerificationError(`Failed to start verification command: ${err.message}`));
      });
      child.on("close", (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (timedOut) {
          resolve({
            exitCode: -1,
            output: `Verification timed out after ${timeoutSeconds}s`,
            timedOut: true
          });
          return;
        }
        resolve({
          exitCode: code ?? -1,
          output: Buffer.concat(chunks).toString("utf8"),
          timedOut: false
        });
      });
    });
  }
  /** Execute a verification command inside an already-prepared full-tree directory. */
  async verifyInDirectory(cwd, command, options) {
    const argv = parseCommand(command);
    const { exitCode, output, timedOut } = await this.execCommand(
      argv,
      cwd,
      options.timeoutSeconds ?? 120
    );
    return {
      verificationRef: `V-${randomUUID3().replace(/-/g, "").slice(0, 10)}`,
      testedAgainstRev: options.testedAgainstRev,
      testedAgainstSha: options.testedAgainstSha,
      passed: exitCode === 0 && !timedOut,
      exitCode,
      logTail: sanitizeLog(output, cwd),
      timedOut,
      conflictFiles: []
    };
  }
  /** Apply agent changes onto a hidden full shadow worktree and run verification. */
  async verifyAgentChanges(repoRoot, options) {
    const argv = parseCommand(options.command);
    const shadowId = `verify-${randomUUID3().replace(/-/g, "").slice(0, 12)}`;
    const shadowPath = await this.worktrees.createShadowWorktree(
      repoRoot,
      shadowId,
      options.integrationSha
    );
    try {
      const { applied, conflictFiles } = await this.worktrees.applyWorktreeChanges(
        options.agentWtPath,
        options.agentBaseSha,
        shadowPath
      );
      if (!applied) {
        return {
          verificationRef: `V-${randomUUID3().replace(/-/g, "").slice(0, 10)}`,
          testedAgainstRev: options.integrationRevId,
          testedAgainstSha: options.integrationSha,
          passed: false,
          exitCode: -1,
          logTail: `Patch apply conflict on files: ${conflictFiles.join(", ")}`,
          timedOut: false,
          conflictFiles
        };
      }
      return await this.verifyInDirectory(shadowPath, argv, {
        testedAgainstRev: options.integrationRevId,
        testedAgainstSha: options.integrationSha,
        timeoutSeconds: options.timeoutSeconds ?? 120
      });
    } finally {
      await this.worktrees.removeWorktree(repoRoot, shadowPath);
    }
  }
  /** Re-run a bug repro command against latest integration; exit 0 => Auto_Closed_Stale. */
  async checkBugFreshness(repoRoot, options) {
    const argv = parseCommand(options.reproCommand);
    const shadowId = `freshness-${randomUUID3().replace(/-/g, "").slice(0, 12)}`;
    const shadowPath = await this.worktrees.createShadowWorktree(
      repoRoot,
      shadowId,
      options.latestIntegrationSha
    );
    try {
      const { exitCode, output, timedOut } = await this.execCommand(
        argv,
        shadowPath,
        options.timeoutSeconds ?? 120
      );
      const stillReproduces = timedOut || exitCode !== 0;
      return {
        testedRevId: options.latestRevId,
        testedSha: options.latestIntegrationSha,
        stillReproduces,
        exitCode,
        resolution: stillReproduces ? "Reproduced" : "Auto_Closed_Stale",
        logTail: sanitizeLog(output, shadowPath),
        timedOut
      };
    } finally {
      await this.worktrees.removeWorktree(repoRoot, shadowPath);
    }
  }
};

// ts/src/bus/guards.ts
function detectWaitCycle(activeEdges, waiterAgentId, targetAgentId) {
  if (waiterAgentId === targetAgentId) {
    return [waiterAgentId, targetAgentId];
  }
  const adj = /* @__PURE__ */ new Map();
  for (const edge of activeEdges) {
    if (edge.state !== "active") continue;
    const list = adj.get(edge.waiterAgentId) ?? [];
    list.push(edge.targetAgentId);
    adj.set(edge.waiterAgentId, list);
  }
  const visited = /* @__PURE__ */ new Set();
  const path22 = [waiterAgentId];
  function dfs(node) {
    path22.push(node);
    if (node === waiterAgentId) {
      return [...path22];
    }
    if (visited.has(node)) {
      path22.pop();
      return null;
    }
    visited.add(node);
    for (const nxt of adj.get(node) ?? []) {
      const found = dfs(nxt);
      if (found !== null) {
        return found;
      }
    }
    path22.pop();
    return null;
  }
  return dfs(targetAgentId);
}
function shouldIncrementDebateRound(existingMessages, senderId, stance) {
  if (stance !== "disagree") {
    return false;
  }
  for (let i = existingMessages.length - 1; i >= 0; i -= 1) {
    const msg = existingMessages[i];
    if (msg.stance === "disagree" || msg.stance === "proposal") {
      return msg.senderId !== senderId;
    }
  }
  return true;
}
function isFixRetryExceeded(consecutiveFails, maxFixRetries) {
  return consecutiveFails >= maxFixRetries;
}
function isBudgetExceeded(totalCostUsd, budgetLimitUsd) {
  return totalCostUsd >= budgetLimitUsd;
}
var SlidingWindowRateLimiter = class {
  maxCalls;
  windowMs;
  clock;
  timestamps = /* @__PURE__ */ new Map();
  constructor(options) {
    this.maxCalls = options?.maxCalls ?? 15;
    this.windowMs = (options?.windowSeconds ?? 60) * 1e3;
    this.clock = options?.clock ?? (() => Date.now());
  }
  checkAndRecord(agentId) {
    const now = this.clock();
    const cutoff = now - this.windowMs;
    const bucket = (this.timestamps.get(agentId) ?? []).filter((ts) => ts > cutoff);
    if (bucket.length >= this.maxCalls) {
      this.timestamps.set(agentId, bucket);
      throw new RateLimitError(
        `Agent ${agentId} exceeded ${this.maxCalls} delegate/ask calls in ${Math.round(this.windowMs / 1e3)}s`
      );
    }
    bucket.push(now);
    this.timestamps.set(agentId, bucket);
  }
};

// ts/src/bus/state-machine.ts
var AGENT_TRANSITIONS = {
  Idle: /* @__PURE__ */ new Set(["Working", "Paused"]),
  Working: /* @__PURE__ */ new Set(["Idle", "Waiting", "Blocked_Human", "Paused", "Error"]),
  Waiting: /* @__PURE__ */ new Set(["Working", "Blocked_Human", "Idle", "Paused"]),
  Blocked_Human: /* @__PURE__ */ new Set(["Idle", "Working", "Paused"]),
  Paused: /* @__PURE__ */ new Set(["Idle", "Working"]),
  Error: /* @__PURE__ */ new Set(["Idle", "Blocked_Human", "Paused"])
};
var TICKET_TRANSITIONS = {
  Open: /* @__PURE__ */ new Set(["In_Progress", "Auto_Closed_Stale", "Cancelled"]),
  In_Progress: /* @__PURE__ */ new Set([
    "Waiting",
    "In_Review",
    "Queued_Merge",
    "Blocked_Human",
    "Cancelled"
  ]),
  Waiting: /* @__PURE__ */ new Set(["In_Progress", "Blocked_Human", "Cancelled"]),
  In_Review: /* @__PURE__ */ new Set(["Queued_Merge", "In_Progress", "Blocked_Human"]),
  Queued_Merge: /* @__PURE__ */ new Set(["Merged", "In_Progress", "Blocked_Human"]),
  Blocked_Human: /* @__PURE__ */ new Set(["In_Progress", "Queued_Merge", "Cancelled"]),
  Merged: /* @__PURE__ */ new Set(),
  Auto_Closed_Stale: /* @__PURE__ */ new Set(),
  Cancelled: /* @__PURE__ */ new Set()
};
var TERMINAL_TICKET_STATES = /* @__PURE__ */ new Set([
  "Merged",
  "Auto_Closed_Stale",
  "Cancelled"
]);
function canTransitionAgent(current, target) {
  return AGENT_TRANSITIONS[current].has(target);
}
function validateAgentTransition(current, target) {
  if (!canTransitionAgent(current, target)) {
    throw new InvalidTransitionError(`Invalid agent transition: ${current} -> ${target}`);
  }
  return target;
}
function canTransitionTicket(current, target) {
  return TICKET_TRANSITIONS[current].has(target);
}
function validateTicketTransition(current, target) {
  if (!canTransitionTicket(current, target)) {
    throw new InvalidTransitionError(`Invalid ticket transition: ${current} -> ${target}`);
  }
  return target;
}

// ts/src/bus/bus-base.ts
var BusBase = class {
  repoRoot;
  runId;
  store;
  profile;
  runner;
  worktrees;
  scopeGuard;
  verifier;
  rateLimiter;
  defaultVerificationCommand;
  onWakeAgent;
  onMergeEnqueued;
  onPlanApproved;
  constructor(options) {
    this.repoRoot = path14.resolve(options.repoRoot);
    this.runId = options.runId;
    this.store = options.store;
    this.profile = options.profile;
    this.runner = options.runner ?? options.worktrees?.runner ?? new GitRunner();
    this.worktrees = options.worktrees ?? new WorktreeManager(this.runner);
    this.scopeGuard = options.scopeGuard ?? new ScopeGuard(this.runner);
    this.verifier = options.verifier ?? new ShadowVerifier(this.worktrees);
    this.rateLimiter = options.rateLimiter ?? new SlidingWindowRateLimiter();
    this.defaultVerificationCommand = options.defaultVerificationCommand ?? ["npm", "test"];
    this.onWakeAgent = options.onWakeAgent;
    this.onMergeEnqueued = options.onMergeEnqueued;
    this.onPlanApproved = options.onPlanApproved;
  }
  setWakeCallback(callback) {
    this.onWakeAgent = callback;
  }
  setMergeTrigger(callback) {
    this.onMergeEnqueued = callback;
  }
  setPlanApprovedCallback(callback) {
    this.onPlanApproved = callback;
  }
  setDefaultVerificationCommand(command) {
    this.defaultVerificationCommand = command;
  }
  getDefaultVerificationCommand() {
    return this.defaultVerificationCommand;
  }
  async notifyWake(agentId, reason) {
    if (this.onWakeAgent) {
      await this.onWakeAgent(agentId, reason);
    }
  }
  async notifyMergeEnqueued() {
    if (this.onMergeEnqueued) {
      await this.onMergeEnqueued();
    }
  }
  async currentBaseline() {
    const run = this.store.getRun(this.runId);
    const latestRev = this.store.getLatestRevision(this.runId);
    const integrationRef = `refs/heads/${run.integrationBranch}`;
    const integrationSha = await this.runner.revParse(this.repoRoot, integrationRef);
    return {
      revId: latestRev?.revId ?? 0,
      integrationSha,
      contractEpoch: run.contractEpoch
    };
  }
  transitionAgent(agentId, targetState, options) {
    const agent = this.store.getAgent(agentId);
    if (agent.state === targetState) {
      return agent;
    }
    validateAgentTransition(agent.state, targetState);
    const token = options?.keepToken ? agent.activeRunToken : options?.activeRunToken ?? null;
    return this.store.setAgentTurnState(agentId, {
      state: targetState,
      activeRunToken: token,
      expectedVersion: agent.version,
      actor: options?.actor ?? "bus"
    });
  }
  transitionTicket(ticketId, targetState, options) {
    const ticket = this.store.getTicket(ticketId);
    if (ticket.state !== targetState) {
      validateTicketTransition(ticket.state, targetState);
    }
    return this.store.updateTicketState(ticketId, {
      state: targetState,
      candidateSha: options?.candidateSha,
      failureLog: options?.failureLog,
      incrementFails: options?.incrementFails,
      resetFails: options?.resetFails,
      expectedVersion: ticket.version,
      actor: options?.actor ?? "bus"
    });
  }
  newId(prefix) {
    return `${prefix}-${randomUUID4().replace(/-/g, "").slice(0, 8)}`;
  }
  async writeHandoff(input) {
    const relPath = `${RUNTIME_DIR_NAME}/handoffs/${input.callerId}.md`;
    const fullPath = path14.join(this.repoRoot, RUNTIME_DIR_NAME, "handoffs", `${input.callerId}.md`);
    const lines = [
      `# Handoff: ${input.callerId}`,
      "",
      "## Summary",
      redactText(input.summary.trim()),
      "",
      "## Next Steps",
      ...input.nextSteps.map((s) => `- ${redactText(s)}`),
      "",
      "## Open Questions",
      ...(input.openQuestions ?? []).map((q) => `- ${redactText(q)}`),
      ""
    ];
    fs12.mkdirSync(path14.dirname(fullPath), { recursive: true });
    fs12.writeFileSync(fullPath, lines.join("\n"), "utf8");
    this.store.recordEvent(this.runId, "HandoffSaved", input.callerId, {
      agentId: input.callerId,
      payload: { path: relPath }
    });
    return {
      ok: true,
      code: "HANDOFF_SAVED",
      data: { path: relPath },
      directive: "EXIT_TURN"
    };
  }
  async escalateToHuman(input) {
    const decisionId = this.newId("D");
    const targetId = input.targetId ?? input.callerId;
    const decision = this.store.createHumanDecision({
      decisionId,
      runId: this.runId,
      triggerReason: "agent_escalated",
      targetType: input.targetType ?? "agent",
      targetId,
      title: `Agent ${input.callerId} escalation: ${input.reason}`,
      summary: input.summary,
      options: input.options.length > 0 ? input.options : ["Proceed", "Cancel"],
      evidence: {
        reason: input.reason,
        recommended: input.recommended ?? null,
        caller_id: input.callerId
      },
      actor: input.callerId
    });
    this.transitionAgent(input.callerId, "Blocked_Human", { actor: input.callerId });
    return {
      ok: true,
      code: "ESCALATED_TO_HUMAN",
      data: { decision_id: decision.decisionId },
      directive: "SUSPEND_NOW_WRITE_HANDOFF"
    };
  }
};

// ts/src/bus/work-ops.ts
import { randomUUID as randomUUID5 } from "node:crypto";

// ts/src/bus/messaging-ops.ts
var MessagingOpsBus = class extends BusBase {
  /** Async delegation: create provenance-stamped ticket, wake callee, caller continues. */
  async delegate(input) {
    try {
      this.rateLimiter.checkAndRecord(input.callerId);
    } catch (err) {
      if (err instanceof RateLimitError) {
        return { ok: false, code: "RATE_LIMITED", data: { error: err.message }, directive: "CONTINUE" };
      }
      throw err;
    }
    const targetAgent = this.store.getAgent(input.toAgent);
    const { revId, integrationSha, contractEpoch } = await this.currentBaseline();
    const ticketId = this.newId("T");
    const threadId = this.newId("TH");
    const fullObjective = input.expectedArtifact ? `${input.objective}
Expected artifact: ${input.expectedArtifact}` : input.objective;
    this.store.createTicket({
      ticketId,
      runId: this.runId,
      kind: "feature",
      title: input.title,
      objective: fullObjective,
      moduleId: input.moduleId ?? targetAgent.moduleId,
      creatorAgentId: input.callerId,
      assigneeAgentId: input.toAgent,
      basedOnRevId: revId,
      basedOnSha: integrationSha,
      contractEpoch,
      state: "Open",
      actor: input.callerId
    });
    this.transitionTicket(ticketId, "In_Progress", { actor: input.callerId });
    this.store.createThread({
      threadId,
      runId: this.runId,
      kind: "question",
      topic: `Delegated: ${input.title}`,
      relatedTicketId: ticketId,
      maxRounds: this.profile.policy.max_debate_rounds,
      actor: input.callerId
    });
    this.store.appendMessage({
      threadId,
      runId: this.runId,
      senderId: input.callerId,
      recipientId: input.toAgent,
      kind: "delegate",
      stance: "proposal",
      content: `[${ticketId}] ${input.title}: ${fullObjective}`,
      basedOnRevId: revId
    });
    await this.notifyWake(input.toAgent, `delegated:${ticketId}`);
    return {
      ok: true,
      code: "DELEGATED",
      data: { ticket_id: ticketId, thread_id: threadId, based_on_rev: revId },
      directive: "CONTINUE"
    };
  }
  /** Sync inquiry: run DFS cycle check, record wait edge, wake callee, return SUSPEND_NOW. */
  async ask(input) {
    try {
      this.rateLimiter.checkAndRecord(input.callerId);
    } catch (err) {
      if (err instanceof RateLimitError) {
        return { ok: false, code: "RATE_LIMITED", data: { error: err.message }, directive: "CONTINUE" };
      }
      throw err;
    }
    this.store.getAgent(input.toAgent);
    const { revId } = await this.currentBaseline();
    let tid;
    if (!input.threadId) {
      tid = this.newId("TH");
      this.store.createThread({
        threadId: tid,
        runId: this.runId,
        kind: "question",
        topic: input.question.slice(0, 120),
        maxRounds: this.profile.policy.max_debate_rounds,
        actor: input.callerId
      });
    } else {
      tid = this.store.getThread(input.threadId).threadId;
    }
    const activeEdges = this.store.listActiveWaitEdges(this.runId);
    const cycle = detectWaitCycle(activeEdges, input.callerId, input.toAgent);
    if (cycle !== null) {
      const cycleSet = new Set(cycle);
      const deadlockedEdgeIds = activeEdges.filter((e) => cycleSet.has(e.waiterAgentId) && cycleSet.has(e.targetAgentId)).map((e) => e.edgeId);
      this.store.markWaitEdgesState(this.runId, deadlockedEdgeIds, "deadlocked", "bus");
      for (const member of [...cycleSet].sort()) {
        this.transitionAgent(member, "Blocked_Human", { actor: "bus" });
      }
      const decisionId = this.newId("D");
      this.store.createHumanDecision({
        decisionId,
        runId: this.runId,
        triggerReason: "deadlock_detected",
        targetType: "thread",
        targetId: tid,
        title: `Deadlock detected: ${cycle.join(" -> ")}`,
        summary: `Synchronous wait cycle detected when ${input.callerId} asked ${input.toAgent}.`,
        options: ["break_cycle_prioritize_caller", "reply_both_with_guidance"],
        evidence: { cycle: [...cycle], thread_id: tid, question: input.question },
        actor: "bus"
      });
      return {
        ok: false,
        code: "DEADLOCK_ESCALATED",
        data: { cycle: [...cycle], decision_id: decisionId, thread_id: tid },
        directive: "SUSPEND_NOW_WRITE_HANDOFF"
      };
    }
    this.store.insertWaitEdge({
      runId: this.runId,
      waiterAgentId: input.callerId,
      targetAgentId: input.toAgent,
      threadId: tid,
      actor: input.callerId
    });
    this.store.appendMessage({
      threadId: tid,
      runId: this.runId,
      senderId: input.callerId,
      recipientId: input.toAgent,
      kind: "ask",
      stance: "neutral",
      content: input.question,
      basedOnRevId: revId
    });
    this.transitionAgent(input.callerId, "Waiting", { actor: input.callerId });
    await this.notifyWake(input.toAgent, `asked:${tid}`);
    return {
      ok: true,
      code: "WAIT_REGISTERED",
      data: { thread_id: tid, waiting_on: input.toAgent, based_on_rev: revId },
      directive: "SUSPEND_NOW_WRITE_HANDOFF"
    };
  }
  /** Post reply, enforce debate round circuit breaker, resolve waits, and wake waiters. */
  async reply(input) {
    const stance = input.stance ?? "neutral";
    const thread = this.store.getThread(input.threadId);
    const existingMsgs = this.store.listThreadMessages(input.threadId);
    const { revId } = await this.currentBaseline();
    const increment = shouldIncrementDebateRound(existingMsgs, input.callerId, stance);
    const newRound = thread.debateRound + (increment ? 1 : 0);
    const votes = { ...thread.votes };
    if (stance === "agree" || stance === "disagree") {
      votes[input.callerId] = stance;
    }
    this.store.appendMessage({
      threadId: input.threadId,
      runId: this.runId,
      senderId: input.callerId,
      recipientId: null,
      kind: "reply",
      stance,
      content: input.content,
      basedOnRevId: revId,
      commitSha: input.commitSha ?? null
    });
    if (stance === "disagree" && newRound >= thread.maxRounds) {
      this.store.updateThread(input.threadId, {
        state: "Escalated_Human",
        debateRound: newRound,
        votes
      });
      const participants = new Set(
        existingMsgs.map((m) => m.senderId).filter((id) => id !== "human" && id !== "system")
      );
      participants.add(input.callerId);
      for (const aid of [...participants].sort()) {
        const ag = this.store.getAgent(aid);
        if (ag.state === "Working" || ag.state === "Waiting") {
          this.transitionAgent(aid, "Blocked_Human", { actor: "bus" });
        }
      }
      const decisionId = this.newId("D");
      this.store.createHumanDecision({
        decisionId,
        runId: this.runId,
        triggerReason: "debate_exceeded",
        targetType: "thread",
        targetId: input.threadId,
        title: `Debate limit reached (${newRound}/${thread.maxRounds}): ${thread.topic}`,
        summary: `Thread ${input.threadId} did not converge after ${newRound} disagreement rounds.`,
        options: ["adopt_option_a", "adopt_option_b", "human_ruling", "grant_two_more_rounds"],
        evidence: {
          thread_id: input.threadId,
          debate_round: newRound,
          max_rounds: thread.maxRounds,
          participants: [...participants].sort()
        },
        actor: "bus"
      });
      return {
        ok: true,
        code: "DEBATE_ESCALATED",
        data: {
          thread_id: input.threadId,
          debate_round: newRound,
          max_rounds: thread.maxRounds,
          decision_id: decisionId
        },
        directive: "SUSPEND_NOW_WRITE_HANDOFF"
      };
    }
    let newState = thread.state;
    if (stance === "agree" && thread.requiredVoters.length > 0 && thread.requiredVoters.every((v) => votes[v] === "agree")) {
      newState = "Consensus";
    }
    this.store.updateThread(input.threadId, { state: newState, debateRound: newRound, votes });
    const resolvedEdges = this.store.resolveWaitEdgesForThread(
      this.runId,
      input.threadId,
      input.callerId,
      input.callerId
    );
    const woken = [];
    for (const edge of resolvedEdges) {
      const remaining = this.store.listAgentActiveWaits(this.runId, edge.waiterAgentId);
      if (remaining.length === 0) {
        const waiter = this.store.getAgent(edge.waiterAgentId);
        if (waiter.state === "Waiting") {
          this.transitionAgent(edge.waiterAgentId, "Idle", { actor: "bus" });
        }
        await this.notifyWake(edge.waiterAgentId, `replied:${input.threadId}`);
        woken.push(edge.waiterAgentId);
      }
    }
    return {
      ok: true,
      code: "REPLIED",
      data: {
        thread_id: input.threadId,
        debate_round: newRound,
        max_rounds: thread.maxRounds,
        thread_state: newState,
        woken_agents: woken
      },
      directive: "CONTINUE"
    };
  }
  /** Open a contract consensus thread requiring architect + affected module owners. */
  async proposeContractChange(input) {
    const { revId } = await this.currentBaseline();
    const agents = this.store.listAgents(this.runId);
    const affectedSet = new Set(input.affectedModules);
    const voters = [
      ...new Set(
        agents.filter((a) => a.role === "architect" || a.moduleId !== null && affectedSet.has(a.moduleId)).map((a) => a.agentId)
      )
    ].sort();
    const threadId = this.newId("TH");
    this.store.createThread({
      threadId,
      runId: this.runId,
      kind: "contract_consensus",
      topic: `Contract change: ${input.contractPath}`,
      maxRounds: this.profile.policy.max_debate_rounds,
      requiredVoters: voters,
      actor: input.callerId
    });
    this.store.appendMessage({
      threadId,
      runId: this.runId,
      senderId: input.callerId,
      recipientId: null,
      kind: "contract",
      stance: "proposal",
      content: `${input.contractPath}: ${input.diffSummary}
Rationale: ${input.rationale}`,
      basedOnRevId: revId
    });
    for (const voter of voters) {
      if (voter !== input.callerId) {
        await this.notifyWake(voter, `contract_proposal:${threadId}`);
      }
    }
    return {
      ok: true,
      code: "CONTRACT_PROPOSAL_OPENED",
      data: { thread_id: threadId, required_voters: voters, based_on_rev: revId },
      directive: "CONTINUE"
    };
  }
  /** Allow human developer to interject in any thread and wake active participants. */
  async interjectHuman(threadId, content) {
    this.store.getThread(threadId);
    const msgs = this.store.listThreadMessages(threadId);
    const { revId } = await this.currentBaseline();
    this.store.appendMessage({
      threadId,
      runId: this.runId,
      senderId: "human",
      recipientId: null,
      kind: "human_interject",
      stance: "neutral",
      content,
      basedOnRevId: revId
    });
    const participants = [
      ...new Set(msgs.map((m) => m.senderId).filter((id) => id !== "human" && id !== "system"))
    ].sort();
    for (const agentId of participants) {
      await this.notifyWake(agentId, `human_interject:${threadId}`);
    }
  }
};

// ts/src/bus/work-ops.ts
function defaultFrozenPathsForRole(role) {
  if (role === "developer") return ["contracts/**", "tests/**"];
  if (role === "qa") return ["src/**", "contracts/**"];
  if (role === "reviewer") return ["**"];
  if (role === "architect") return ["src/**", "tests/**"];
  return ["contracts/**", "tests/**"];
}
var WorkOpsBus = class extends MessagingOpsBus {
  /** Register dynamic repository modules with static overlap rejection before approval/spawning. */
  async proposePlan(input) {
    const caller = this.store.getAgent(input.callerId);
    if (caller.role !== "architect") {
      return {
        ok: false,
        code: "FORBIDDEN_ROLE",
        data: { error: "Only the architect role may call propose_plan." },
        directive: "CONTINUE"
      };
    }
    if (input.modules.length === 0) {
      return {
        ok: false,
        code: "EMPTY_PLAN",
        data: { error: "At least one module must be proposed." },
        directive: "CONTINUE"
      };
    }
    const normalizedModules = input.modules.map((mod) => ({
      moduleId: String(mod.module_id).trim(),
      name: String(mod.name).trim(),
      writeScope: (mod.write_scope ?? []).map((p) => normalizePosixRelpath(String(p))),
      contractPaths: (mod.contract_paths ?? []).map((p) => normalizePosixRelpath(String(p))),
      dependsOn: (mod.depends_on ?? []).map((d) => String(d).trim()).filter(Boolean)
    }));
    const overlaps = detectScopeOverlaps(normalizedModules);
    if (overlaps.length > 0) {
      return {
        ok: false,
        code: "MODULE_SCOPE_OVERLAP",
        data: {
          error: "Proposed modules have overlapping write_scope boundaries; assign disjoint paths.",
          overlaps
        },
        directive: "CONTINUE"
      };
    }
    if (this.profile.policy.hide_tests_from_devs) {
      const forbiddenTestScopes = normalizedModules.flatMap(
        (m) => m.writeScope.filter((p) => p === "tests" || p.startsWith("tests/")).map((p) => `${m.moduleId}:${p}`)
      );
      if (forbiddenTestScopes.length > 0) {
        return {
          ok: false,
          code: "FROZEN_TESTS_IN_DEV_SCOPE",
          data: {
            error: "tests/** is hidden and frozen for developers (managed by hidden Shadow Verification & independent QA). Remove tests/** from developer write_scope and resubmit propose_plan.",
            forbidden: forbiddenTestScopes
          },
          directive: "CONTINUE"
        };
      }
    }
    const serializedModules = [];
    for (const mod of normalizedModules) {
      this.store.upsertModule({
        runId: this.runId,
        moduleId: mod.moduleId,
        name: mod.name,
        writeScope: mod.writeScope,
        contractPaths: mod.contractPaths,
        dependsOn: mod.dependsOn,
        actor: input.callerId
      });
      serializedModules.push({
        module_id: mod.moduleId,
        name: mod.name,
        write_scope: mod.writeScope,
        contract_paths: mod.contractPaths,
        depends_on: mod.dependsOn
      });
    }
    if (input.verificationCommand) {
      this.setDefaultVerificationCommand(input.verificationCommand);
    }
    const ticketsList = [...input.initialTickets ?? []];
    const { revId } = await this.currentBaseline();
    this.store.recordEvent(this.runId, "PlanProposed", input.callerId, {
      agentId: input.callerId,
      revId,
      payload: {
        summary: input.summary,
        modules: serializedModules,
        initial_tickets: ticketsList,
        verification_command: input.verificationCommand ?? null
      }
    });
    if (this.profile.policy.require_plan_approval) {
      const decisionId = `D-PLAN-${randomUUID5().replace(/-/g, "").slice(0, 6)}`;
      this.store.updateRunStatus(this.runId, "awaiting_plan", input.callerId);
      this.store.createHumanDecision({
        decisionId,
        runId: this.runId,
        triggerReason: "plan_approval",
        targetType: "run",
        targetId: this.runId,
        title: "Approve Architecture & Dynamic Module Plan",
        summary: input.summary,
        options: ["approve_plan", "reject_plan"],
        evidence: {
          modules: serializedModules,
          initial_tickets: ticketsList
        },
        actor: input.callerId
      });
      return {
        ok: true,
        code: "PLAN_AWAITING_APPROVAL",
        data: {
          decision_id: decisionId,
          modules: normalizedModules.map((m) => m.moduleId)
        },
        directive: "SUSPEND_NOW_WRITE_HANDOFF"
      };
    }
    const spawned = this.onPlanApproved ? await this.onPlanApproved(ticketsList) : [];
    return {
      ok: true,
      code: "PLAN_APPROVED_SPAWNED",
      data: {
        modules: normalizedModules.map((m) => m.moduleId),
        spawned_agents: [...spawned]
      },
      directive: "CONTINUE"
    };
  }
  findActiveTicketForAgent(agentId, ticketId) {
    if (ticketId) return ticketId;
    const tickets = this.store.listTickets(this.runId, agentId);
    for (let i = tickets.length - 1; i >= 0; i -= 1) {
      const t = tickets[i];
      if (t.state === "In_Progress" || t.state === "Open") {
        return t.ticketId;
      }
    }
    return null;
  }
  async runVerification(input) {
    const agent = this.store.getAgent(input.callerId);
    if (!agent.worktreePath) {
      return {
        ok: false,
        code: "NO_WORKTREE",
        data: { error: `Agent ${input.callerId} has no assigned worktree` },
        directive: "CONTINUE"
      };
    }
    const { revId, integrationSha } = await this.currentBaseline();
    const baseSha = agent.lastGreenSha ?? integrationSha;
    const cmd = input.command ?? this.defaultVerificationCommand;
    const ver = await this.verifier.verifyAgentChanges(this.repoRoot, {
      integrationSha,
      integrationRevId: revId,
      agentWtPath: agent.worktreePath,
      agentBaseSha: baseSha,
      command: cmd,
      timeoutSeconds: this.profile.policy.turn_timeout_seconds
    });
    this.store.recordEvent(
      this.runId,
      ver.passed ? "VerificationPassed" : "VerificationFailed",
      input.callerId,
      {
        agentId: input.callerId,
        revId,
        payload: {
          verification_ref: ver.verificationRef,
          mode: input.mode ?? "unit",
          exit_code: ver.exitCode,
          timed_out: ver.timedOut
        }
      }
    );
    if (ver.passed) {
      return {
        ok: true,
        code: "VERIFY_PASSED",
        data: {
          verification_ref: ver.verificationRef,
          tested_against_rev: ver.testedAgainstRev,
          exit_code: ver.exitCode,
          log_tail: ver.logTail
        },
        directive: "CONTINUE"
      };
    }
    const activeTid = this.findActiveTicketForAgent(input.callerId, input.ticketId);
    if (activeTid) {
      let ticket = this.store.getTicket(activeTid);
      if (ticket.state === "Open") {
        ticket = this.transitionTicket(activeTid, "In_Progress", { actor: input.callerId });
      }
      if (ticket.state === "In_Progress") {
        ticket = this.transitionTicket(activeTid, "In_Progress", {
          failureLog: ver.logTail,
          incrementFails: true,
          actor: input.callerId
        });
        if (isFixRetryExceeded(ticket.consecutiveFails, this.profile.policy.max_fix_retries)) {
          this.transitionTicket(activeTid, "Blocked_Human", { actor: "bus" });
          this.transitionAgent(input.callerId, "Blocked_Human", { actor: "bus" });
          const decisionId = this.newId("D");
          this.store.createHumanDecision({
            decisionId,
            runId: this.runId,
            triggerReason: "fix_retries_exceeded",
            targetType: "ticket",
            targetId: activeTid,
            title: `Fix retries exceeded (${ticket.consecutiveFails}/${this.profile.policy.max_fix_retries}): ${ticket.title}`,
            summary: `Agent ${input.callerId} failed verification consecutively on ${activeTid}.`,
            options: ["retry_with_guidance", "rollback_and_retry", "cancel_ticket"],
            evidence: {
              ticket_id: activeTid,
              agent_id: input.callerId,
              consecutive_fails: ticket.consecutiveFails,
              log_tail: ver.logTail
            },
            actor: "bus"
          });
          return {
            ok: false,
            code: "FIX_RETRIES_ESCALATED",
            data: {
              verification_ref: ver.verificationRef,
              ticket_id: activeTid,
              decision_id: decisionId,
              consecutive_fails: ticket.consecutiveFails,
              log_tail: ver.logTail
            },
            directive: "SUSPEND_NOW_WRITE_HANDOFF"
          };
        }
      }
    }
    return {
      ok: false,
      code: "VERIFY_FAILED",
      data: {
        verification_ref: ver.verificationRef,
        tested_against_rev: ver.testedAgainstRev,
        exit_code: ver.exitCode,
        log_tail: ver.logTail,
        conflict_files: [...ver.conflictFiles]
      },
      directive: "CONTINUE"
    };
  }
  async submitWork(input) {
    const agent = this.store.getAgent(input.callerId);
    let ticket = this.store.getTicket(input.ticketId);
    if (!agent.worktreePath || !agent.branchName) {
      return {
        ok: false,
        code: "NO_WORKTREE",
        data: { error: `Agent ${input.callerId} has no assigned worktree` },
        directive: "CONTINUE"
      };
    }
    if (ticket.state === "Open") {
      ticket = this.transitionTicket(input.ticketId, "In_Progress", { actor: input.callerId });
    }
    const { revId, integrationSha, contractEpoch } = await this.currentBaseline();
    const lastGreen = agent.lastGreenSha ?? integrationSha;
    const frozen = defaultFrozenPathsForRole(agent.role);
    const { check, newSha } = await this.scopeGuard.commitVerifiedChanges({
      repoRoot: this.repoRoot,
      wtPath: agent.worktreePath,
      agentId: input.callerId,
      baseSha: lastGreen,
      lastGreenSha: lastGreen,
      writeScope: agent.writeScope,
      frozenPaths: frozen,
      commitMessage: `[${input.ticketId}] ${input.summary}`
    });
    if (!check.ok || newSha === null) {
      const updatedTicket = this.transitionTicket(input.ticketId, "In_Progress", {
        failureLog: `Scope violation: ${check.outOfScope.join(", ")}`,
        incrementFails: true,
        actor: "bus"
      });
      this.store.recordEvent(this.runId, "ScopeViolationRolledBack", "bus", {
        agentId: input.callerId,
        revId,
        payload: {
          ticket_id: input.ticketId,
          out_of_scope: [...check.outOfScope],
          snapshot_path: check.snapshotPath
        }
      });
      let directive = "RETRY_IN_SCOPE";
      let decisionId = null;
      if (isFixRetryExceeded(updatedTicket.consecutiveFails, this.profile.policy.max_fix_retries)) {
        this.transitionTicket(input.ticketId, "Blocked_Human", { actor: "bus" });
        this.transitionAgent(input.callerId, "Blocked_Human", { actor: "bus" });
        decisionId = this.newId("D");
        this.store.createHumanDecision({
          decisionId,
          runId: this.runId,
          triggerReason: "scope_violation",
          targetType: "ticket",
          targetId: input.ticketId,
          title: `Repeated scope violations by ${input.callerId}`,
          summary: `Out-of-scope edits rolled back: ${check.outOfScope.join(", ")}`,
          options: ["warn_and_retry", "cancel_ticket"],
          evidence: {
            out_of_scope: [...check.outOfScope],
            snapshot_path: check.snapshotPath,
            agent_id: input.callerId
          },
          actor: "bus"
        });
        directive = "SUSPEND_NOW_WRITE_HANDOFF";
      }
      return {
        ok: false,
        code: "SCOPE_VIOLATION_ROLLED_BACK",
        data: {
          out_of_scope: [...check.outOfScope],
          reset_to_sha: check.resetToSha,
          snapshot_path: check.snapshotPath,
          decision_id: decisionId
        },
        directive
      };
    }
    this.store.updateAgentWorkspace(input.callerId, {
      worktreePath: agent.worktreePath,
      branchName: agent.branchName,
      currentRevId: revId,
      lastGreenSha: newSha,
      actor: input.callerId
    });
    const reviewers = this.store.listAgents(this.runId).filter((a) => a.role === "reviewer");
    if (this.profile.roles.reviewer > 0 && reviewers.length > 0 && (ticket.kind === "feature" || ticket.kind === "bug")) {
      this.transitionTicket(input.ticketId, "In_Review", {
        candidateSha: newSha,
        actor: input.callerId
      });
      const reviewerId = reviewers[0].agentId;
      const threadId = this.newId("TH");
      this.store.createThread({
        threadId,
        runId: this.runId,
        kind: "review",
        topic: `Review ${input.ticketId}: ${input.summary}`,
        relatedTicketId: input.ticketId,
        maxRounds: this.profile.policy.max_debate_rounds,
        actor: input.callerId
      });
      this.store.appendMessage({
        threadId,
        runId: this.runId,
        senderId: input.callerId,
        recipientId: reviewerId,
        kind: "review",
        stance: "proposal",
        content: `Review request for review_id=${input.ticketId} (commit ${newSha.slice(0, 8)}): ${input.summary}
Rationale: ${input.rationale ?? ""}
When done, call submit_review(review_id="${input.ticketId}", verdict="approve"|"request_changes", comments="...").`,
        basedOnRevId: revId,
        commitSha: newSha
      });
      await this.notifyWake(reviewerId, `review_requested:${input.ticketId}`);
      return {
        ok: true,
        code: "SUBMITTED_FOR_REVIEW",
        data: {
          ticket_id: input.ticketId,
          commit_sha: newSha,
          reviewer_id: reviewerId,
          review_thread_id: threadId,
          verification_ref: input.verificationRef
        },
        directive: "CONTINUE"
      };
    }
    this.transitionTicket(input.ticketId, "Queued_Merge", {
      candidateSha: newSha,
      actor: input.callerId
    });
    const entry = this.store.enqueueMerge({
      runId: this.runId,
      ticketId: input.ticketId,
      agentId: input.callerId,
      branchName: agent.branchName,
      candidateSha: newSha,
      basedOnRevId: revId,
      contractEpoch,
      actor: input.callerId
    });
    await this.notifyMergeEnqueued();
    return {
      ok: true,
      code: "QUEUED_FOR_MERGE",
      data: {
        ticket_id: input.ticketId,
        commit_sha: newSha,
        queue_id: entry.queueId,
        verification_ref: input.verificationRef
      },
      directive: "CONTINUE"
    };
  }
  async requestReview(input) {
    const reviewers = this.store.listAgents(this.runId).filter((a) => a.role === "reviewer");
    if (reviewers.length === 0) {
      return {
        ok: false,
        code: "NO_REVIEWER_AVAILABLE",
        data: { error: "No reviewer agent configured" },
        directive: "CONTINUE"
      };
    }
    const reviewerId = reviewers[0].agentId;
    const { revId } = await this.currentBaseline();
    const tid = this.findActiveTicketForAgent(input.callerId, input.ticketId);
    if (tid) {
      let t = this.store.getTicket(tid);
      if (t.state === "Open") {
        t = this.transitionTicket(tid, "In_Progress", { actor: input.callerId });
      }
      if (t.state === "In_Progress") {
        this.transitionTicket(tid, "In_Review", {
          candidateSha: input.commitSha,
          actor: input.callerId
        });
      }
    }
    const threadId = this.newId("TH");
    this.store.createThread({
      threadId,
      runId: this.runId,
      kind: "review",
      topic: `Review ${tid ?? input.commitSha.slice(0, 8)}: ${input.summary}`,
      relatedTicketId: tid,
      maxRounds: this.profile.policy.max_debate_rounds,
      actor: input.callerId
    });
    this.store.appendMessage({
      threadId,
      runId: this.runId,
      senderId: input.callerId,
      recipientId: reviewerId,
      kind: "review",
      stance: "proposal",
      content: `Please review ${input.commitSha.slice(0, 8)}: ${input.summary}`,
      basedOnRevId: revId,
      commitSha: input.commitSha
    });
    await this.notifyWake(reviewerId, `review_requested:${tid ?? input.commitSha.slice(0, 8)}`);
    return {
      ok: true,
      code: "REVIEW_REQUESTED",
      data: { review_id: tid ?? threadId, thread_id: threadId, reviewer_id: reviewerId },
      directive: "CONTINUE"
    };
  }
  async submitReview(input) {
    let ticket;
    try {
      ticket = this.store.getTicket(input.reviewId);
    } catch (err) {
      if (!(err instanceof RecordNotFoundError)) throw err;
      const thread = this.store.getThread(input.reviewId);
      if (!thread.relatedTicketId) throw err;
      ticket = this.store.getTicket(thread.relatedTicketId);
    }
    const { revId, contractEpoch } = await this.currentBaseline();
    if (input.verdict === "approve") {
      const owner = this.store.getAgent(ticket.assigneeAgentId);
      if (!ticket.candidateSha || !owner.branchName) {
        return {
          ok: false,
          code: "MISSING_CANDIDATE_SHA",
          data: { ticket_id: ticket.ticketId },
          directive: "CONTINUE"
        };
      }
      this.transitionTicket(ticket.ticketId, "Queued_Merge", { actor: input.callerId });
      const entry = this.store.enqueueMerge({
        runId: this.runId,
        ticketId: ticket.ticketId,
        agentId: owner.agentId,
        branchName: owner.branchName,
        candidateSha: ticket.candidateSha,
        basedOnRevId: revId,
        contractEpoch,
        actor: input.callerId
      });
      await this.notifyMergeEnqueued();
      return {
        ok: true,
        code: "REVIEW_APPROVED",
        data: { ticket_id: ticket.ticketId, queue_id: entry.queueId },
        directive: "CONTINUE"
      };
    }
    this.transitionTicket(ticket.ticketId, "In_Progress", {
      failureLog: `Review changes requested by ${input.callerId}: ${input.comments}`,
      actor: input.callerId
    });
    const threadId = this.newId("TH");
    this.store.createThread({
      threadId,
      runId: this.runId,
      kind: "review",
      topic: `Changes requested on ${ticket.ticketId}`,
      relatedTicketId: ticket.ticketId,
      maxRounds: this.profile.policy.max_debate_rounds,
      actor: input.callerId
    });
    this.store.appendMessage({
      threadId,
      runId: this.runId,
      senderId: input.callerId,
      recipientId: ticket.assigneeAgentId,
      kind: "review",
      stance: "disagree",
      content: input.comments,
      basedOnRevId: revId
    });
    await this.notifyWake(ticket.assigneeAgentId, `review_changes:${ticket.ticketId}`);
    return {
      ok: true,
      code: "REVIEW_CHANGES_REQUESTED",
      data: { ticket_id: ticket.ticketId, owner: ticket.assigneeAgentId },
      directive: "CONTINUE"
    };
  }
  async reportBug(input) {
    const { revId, integrationSha, contractEpoch } = await this.currentBaseline();
    const freshness = await this.verifier.checkBugFreshness(this.repoRoot, {
      latestIntegrationSha: integrationSha,
      latestRevId: revId,
      reproCommand: input.reproCommand,
      timeoutSeconds: this.profile.policy.turn_timeout_seconds
    });
    const agents = this.store.listAgents(this.runId);
    const owner = agents.find((a) => a.role === "developer" && a.moduleId === input.targetModule) ?? agents.find((a) => a.role === "architect") ?? agents[0];
    if (!owner) {
      throw new RecordNotFoundError(`No agents registered for run ${this.runId}`);
    }
    const reproStr = typeof input.reproCommand === "string" ? input.reproCommand : input.reproCommand.join(" ");
    const ticketId = this.newId("BUG");
    this.store.createTicket({
      ticketId,
      runId: this.runId,
      kind: "bug",
      title: input.title,
      objective: `Fix bug in module \`${input.targetModule}\` reproduced via: ${reproStr}`,
      moduleId: input.targetModule,
      creatorAgentId: input.callerId,
      assigneeAgentId: owner.agentId,
      basedOnRevId: revId,
      basedOnSha: integrationSha,
      contractEpoch,
      state: "Open",
      reproCommand: reproStr,
      actor: input.callerId
    });
    if (!freshness.stillReproduces) {
      this.transitionTicket(ticketId, "Auto_Closed_Stale", {
        failureLog: `Resolved_By_Newer_Revision (v${revId})`,
        actor: "bus"
      });
      return {
        ok: true,
        code: "AUTO_CLOSED_STALE",
        data: {
          ticket_id: ticketId,
          repro_tested_rev: revId,
          message: `Bug no longer reproduces on v${revId}.`
        },
        directive: "CONTINUE"
      };
    }
    const freshLog = freshness.logTail || input.log || "";
    this.transitionTicket(ticketId, "In_Progress", { failureLog: freshLog, actor: "bus" });
    const threadId = this.newId("TH");
    this.store.createThread({
      threadId,
      runId: this.runId,
      kind: "question",
      topic: `Bug ${ticketId}: ${input.title}`,
      relatedTicketId: ticketId,
      maxRounds: this.profile.policy.max_debate_rounds,
      actor: input.callerId
    });
    this.store.appendMessage({
      threadId,
      runId: this.runId,
      senderId: input.callerId,
      recipientId: owner.agentId,
      kind: "bug",
      stance: "neutral",
      content: `[${ticketId} verified on v${revId}] ${input.title}
${freshLog}`,
      basedOnRevId: revId
    });
    await this.notifyWake(owner.agentId, `bug_dispatched:${ticketId}`);
    return {
      ok: true,
      code: "BUG_DISPATCHED",
      data: {
        ticket_id: ticketId,
        owner: owner.agentId,
        verified_rev: revId,
        log_tail: freshLog
      },
      directive: "CONTINUE"
    };
  }
  /** QA or verification specialist signs off on the latest integrated revision. */
  async signoffQa(input) {
    const ticket = this.store.getTicket(input.ticketId);
    const { revId, integrationSha } = await this.currentBaseline();
    if (input.passed) {
      if (ticket.state === "Open") {
        this.transitionTicket(ticket.ticketId, "In_Progress", { actor: input.callerId });
      }
      if (this.store.getTicket(ticket.ticketId).state === "In_Progress") {
        this.transitionTicket(ticket.ticketId, "Queued_Merge", {
          candidateSha: integrationSha,
          actor: input.callerId
        });
      }
      if (this.store.getTicket(ticket.ticketId).state === "Queued_Merge") {
        this.transitionTicket(ticket.ticketId, "Merged", {
          candidateSha: integrationSha,
          actor: input.callerId
        });
      }
      this.store.recordEvent(this.runId, "QaSignedOff", input.callerId, {
        agentId: input.callerId,
        revId,
        payload: {
          ticket_id: ticket.ticketId,
          passed: true,
          summary: input.summary,
          verified_sha: integrationSha
        }
      });
      return {
        ok: true,
        code: "QA_SIGNED_OFF",
        data: { ticket_id: ticket.ticketId, verified_rev: revId, verified_sha: integrationSha },
        directive: "CONTINUE"
      };
    }
    if (ticket.state === "Open") {
      this.transitionTicket(ticket.ticketId, "In_Progress", { actor: input.callerId });
    }
    this.transitionTicket(ticket.ticketId, "In_Progress", {
      failureLog: input.findings || input.summary,
      incrementFails: true,
      actor: input.callerId
    });
    this.store.recordEvent(this.runId, "QaSignoffFailed", input.callerId, {
      agentId: input.callerId,
      revId,
      payload: {
        ticket_id: ticket.ticketId,
        passed: false,
        summary: input.summary,
        findings: input.findings ?? ""
      }
    });
    return {
      ok: true,
      code: "QA_SIGNOFF_FAILED",
      data: {
        ticket_id: ticket.ticketId,
        verified_rev: revId,
        message: "Use report_bug to dispatch reproducible defects to module owners."
      },
      directive: "CONTINUE"
    };
  }
};

// ts/src/bus/decision-ops.ts
var CollaborationBus = class extends WorkOpsBus {
  /** Apply human ruling atomically, unblock affected entities, and trigger wakeups. */
  async resolveHumanDecision(input) {
    const resolved = this.store.resolveHumanDecision(
      input.decisionId,
      input.chosenOption,
      input.humanGuidance ?? null,
      "human"
    );
    const guidance = input.humanGuidance ?? `Human chose option: ${input.chosenOption}`;
    const { revId } = await this.currentBaseline();
    if (resolved.triggerReason === "fix_retries_exceeded" || resolved.triggerReason === "scope_violation") {
      if (resolved.targetType === "agent") {
        await this.unblockAndWakeAgent(resolved.targetId, `decision:${input.decisionId}`);
      } else {
        const ticket = this.store.getTicket(resolved.targetId);
        if (input.chosenOption === "cancel_ticket" || input.chosenOption === "abort") {
          validateTicketTransition(ticket.state, "Cancelled");
          this.store.updateTicketHumanGuidance(ticket.ticketId, guidance, "Cancelled", false, "human");
        } else {
          validateTicketTransition(ticket.state, "In_Progress");
          this.store.updateTicketHumanGuidance(ticket.ticketId, guidance, "In_Progress", true, "human");
        }
        await this.unblockAndWakeAgent(ticket.assigneeAgentId, `decision:${input.decisionId}`);
      }
    } else if (resolved.triggerReason === "debate_exceeded") {
      const threadId = resolved.targetId;
      if (input.chosenOption === "grant_two_more_rounds") {
        this.store.updateThread(threadId, { state: "Open", debateRound: 0, actor: "human" });
      } else {
        this.store.updateThread(threadId, { state: "Resolved_Human", actor: "human" });
      }
      this.store.appendMessage({
        threadId,
        runId: this.runId,
        senderId: "human",
        recipientId: null,
        kind: "human_interject",
        stance: "neutral",
        content: `[HUMAN RULING: ${input.chosenOption}] ${guidance}`,
        basedOnRevId: revId
      });
      const participants = Array.isArray(resolved.evidence.participants) ? resolved.evidence.participants.map(String) : [];
      for (const aid of participants) {
        await this.unblockAndWakeAgent(aid, `decision:${input.decisionId}`);
      }
    } else if (resolved.triggerReason === "deadlock_detected") {
      const threadId = resolved.targetId;
      const cycle = Array.isArray(resolved.evidence.cycle) ? [...new Set(resolved.evidence.cycle.map(String))].sort() : [];
      const activeEdges = this.store.listActiveWaitEdges(this.runId);
      if (activeEdges.length > 0) {
        this.store.markWaitEdgesState(
          this.runId,
          activeEdges.map((e) => e.edgeId),
          "cancelled",
          "human"
        );
      }
      this.store.appendMessage({
        threadId,
        runId: this.runId,
        senderId: "human",
        recipientId: null,
        kind: "human_interject",
        stance: "neutral",
        content: `[DEADLOCK RESOLVED: ${input.chosenOption}] ${guidance}`,
        basedOnRevId: revId
      });
      for (const aid of cycle) {
        await this.unblockAndWakeAgent(aid, `decision:${input.decisionId}`);
      }
    } else if (resolved.triggerReason === "agent_escalated") {
      const caller = String(resolved.evidence.caller_id ?? resolved.targetId);
      await this.unblockAndWakeAgent(caller, `decision:${input.decisionId}`);
    } else if (resolved.triggerReason === "budget_exceeded") {
      if (input.chosenOption !== "stop_run") {
        this.store.updateRunStatus(this.runId, "running", "human");
      }
    } else if (resolved.triggerReason === "plan_approval") {
      this.store.updateRunStatus(this.runId, "running", "human");
      const architects = this.store.listAgents(this.runId).filter((a) => a.role === "architect");
      if (input.chosenOption === "reject_plan") {
        const threadId = this.newId("TH");
        this.store.createThread({
          threadId,
          runId: this.runId,
          kind: "question",
          topic: `Plan revision requested (${input.decisionId})`,
          maxRounds: this.profile.policy.max_debate_rounds,
          actor: "human"
        });
        for (const arch of architects) {
          this.store.appendMessage({
            threadId,
            runId: this.runId,
            senderId: "human",
            recipientId: arch.agentId,
            kind: "human_interject",
            stance: "disagree",
            content: `[PLAN REJECTED] Please revise and re-call propose_plan. Guidance: ${guidance}`,
            basedOnRevId: revId
          });
          await this.unblockAndWakeAgent(arch.agentId, `plan_rejected:${input.decisionId}`);
        }
      } else {
        const initialTickets = Array.isArray(resolved.evidence.initial_tickets) ? resolved.evidence.initial_tickets : [];
        if (this.onPlanApproved) {
          await this.onPlanApproved(initialTickets);
        }
        if (initialTickets.length === 0) {
          for (const arch of architects) {
            await this.unblockAndWakeAgent(arch.agentId, `plan_approved:${input.decisionId}`);
          }
        } else {
          for (const arch of architects) {
            if (arch.state === "Blocked_Human") {
              this.transitionAgent(arch.agentId, "Idle", { actor: "human" });
            }
          }
        }
      }
    }
    return resolved;
  }
  async unblockAndWakeAgent(agentId, reason) {
    const agent = this.store.getAgent(agentId);
    if (agent.state === "Blocked_Human") {
      this.transitionAgent(agentId, "Idle", { actor: "human" });
    }
    await this.notifyWake(agentId, reason);
  }
};

// ts/src/mcp/http-bridge.ts
import http from "node:http";

// ts/src/mcp/schemas.ts
var ProposedModuleSchema = external_exports.object({
  module_id: external_exports.string().min(1),
  name: external_exports.string().min(1),
  write_scope: external_exports.array(external_exports.string().min(1)).min(1),
  contract_paths: external_exports.array(external_exports.string().min(1)).default([]),
  depends_on: external_exports.array(external_exports.string().min(1)).default([])
}).strict();
var ProposePlanInputSchema = external_exports.object({
  summary: external_exports.string().min(1),
  modules: external_exports.array(ProposedModuleSchema).min(1),
  initial_tickets: external_exports.array(external_exports.record(external_exports.string(), external_exports.unknown())).default([]),
  verification_command: external_exports.union([external_exports.string().min(1), external_exports.array(external_exports.string().min(1)).min(1)]).nullable().optional()
}).strict();
var DelegateInputSchema = external_exports.object({
  to_agent: external_exports.string().min(1),
  title: external_exports.string().min(1),
  objective: external_exports.string().min(1),
  expected_artifact: external_exports.string().default(""),
  priority: external_exports.number().int().default(0),
  module_id: external_exports.string().min(1).nullable().optional()
}).strict();
var AskInputSchema = external_exports.object({
  to_agent: external_exports.string().min(1),
  question: external_exports.string().min(1),
  thread_id: external_exports.string().min(1).nullable().optional()
}).strict();
var ReplyInputSchema = external_exports.object({
  thread_id: external_exports.string().min(1),
  content: external_exports.string().min(1),
  stance: external_exports.enum(["neutral", "proposal", "agree", "disagree"]).default("neutral"),
  commit_sha: external_exports.string().min(1).nullable().optional()
}).strict();
var SubmitWorkInputSchema = external_exports.object({
  ticket_id: external_exports.string().min(1),
  summary: external_exports.string().min(1),
  verification_ref: external_exports.string().min(1),
  rationale: external_exports.string().default("")
}).strict();
var RequestReviewInputSchema = external_exports.object({
  commit_sha: external_exports.string().min(1),
  summary: external_exports.string().min(1),
  ticket_id: external_exports.string().min(1).nullable().optional()
}).strict();
var SubmitReviewInputSchema = external_exports.object({
  review_id: external_exports.string().min(1),
  verdict: external_exports.enum(["approve", "request_changes"]),
  comments: external_exports.string().default("")
}).strict();
var ReportBugInputSchema = external_exports.object({
  target_module: external_exports.string().min(1),
  title: external_exports.string().min(1),
  repro_command: external_exports.union([external_exports.string().min(1), external_exports.array(external_exports.string().min(1)).min(1)]),
  log: external_exports.string().default("")
}).strict();
var ProposeContractChangeInputSchema = external_exports.object({
  contract_path: external_exports.string().min(1),
  diff_summary: external_exports.string().min(1),
  rationale: external_exports.string().min(1),
  affected_modules: external_exports.array(external_exports.string().min(1)).default([])
}).strict();
var RunVerificationInputSchema = external_exports.object({
  mode: external_exports.enum(["unit", "integration", "build"]).default("unit"),
  command: external_exports.union([external_exports.string().min(1), external_exports.array(external_exports.string().min(1)).min(1)]).nullable().optional(),
  ticket_id: external_exports.string().min(1).nullable().optional()
}).strict();
var WriteHandoffInputSchema = external_exports.object({
  summary: external_exports.string().min(1),
  next_steps: external_exports.array(external_exports.string()).default([]),
  open_questions: external_exports.array(external_exports.string()).default([])
}).strict();
var SignoffQaInputSchema = external_exports.object({
  ticket_id: external_exports.string().min(1),
  passed: external_exports.boolean(),
  summary: external_exports.string().min(1),
  findings: external_exports.string().default("")
}).strict();
var EscalateToHumanInputSchema = external_exports.object({
  reason: external_exports.string().min(1),
  summary: external_exports.string().min(1),
  options: external_exports.array(external_exports.string().min(1)).min(1),
  recommended: external_exports.string().min(1).nullable().optional(),
  target_type: external_exports.enum(["run", "thread", "ticket", "agent"]).default("agent"),
  target_id: external_exports.string().min(1).nullable().optional()
}).strict();
var MCP_TOOL_DEFINITIONS = [
  {
    name: "propose_plan",
    description: "Architect proposes dynamic repository modules (disjoint write_scope) and initial tickets.",
    inputSchema: {
      type: "object",
      required: ["summary", "modules"],
      properties: {
        summary: { type: "string" },
        modules: {
          type: "array",
          items: {
            type: "object",
            required: ["module_id", "name", "write_scope"],
            properties: {
              module_id: { type: "string" },
              name: { type: "string" },
              write_scope: { type: "array", items: { type: "string" } },
              contract_paths: { type: "array", items: { type: "string" } },
              depends_on: { type: "array", items: { type: "string" } }
            }
          }
        },
        initial_tickets: { type: "array", items: { type: "object" } },
        verification_command: { type: "string" }
      }
    }
  },
  {
    name: "delegate",
    description: "Asynchronously delegate a task ticket to a teammate.",
    inputSchema: {
      type: "object",
      required: ["to_agent", "title", "objective"],
      properties: {
        to_agent: { type: "string" },
        title: { type: "string" },
        objective: { type: "string" },
        expected_artifact: { type: "string" },
        priority: { type: "integer" },
        module_id: { type: "string" }
      }
    }
  },
  {
    name: "ask",
    description: "Synchronously ask a teammate; returns SUSPEND_NOW_WRITE_HANDOFF.",
    inputSchema: {
      type: "object",
      required: ["to_agent", "question"],
      properties: {
        to_agent: { type: "string" },
        question: { type: "string" },
        thread_id: { type: "string" }
      }
    }
  },
  {
    name: "reply",
    description: "Reply to an existing thread and wake waiting teammates.",
    inputSchema: {
      type: "object",
      required: ["thread_id", "content"],
      properties: {
        thread_id: { type: "string" },
        content: { type: "string" },
        stance: { type: "string", enum: ["neutral", "proposal", "agree", "disagree"] },
        commit_sha: { type: "string" }
      }
    }
  },
  {
    name: "submit_work",
    description: "Audit changes physically via ScopeGuard, commit, and route to review/merge.",
    inputSchema: {
      type: "object",
      required: ["ticket_id", "summary", "verification_ref"],
      properties: {
        ticket_id: { type: "string" },
        summary: { type: "string" },
        verification_ref: { type: "string" },
        rationale: { type: "string" }
      }
    }
  },
  {
    name: "request_review",
    description: "Asynchronously request code review for a commit.",
    inputSchema: {
      type: "object",
      required: ["commit_sha", "summary"],
      properties: {
        commit_sha: { type: "string" },
        summary: { type: "string" },
        ticket_id: { type: "string" }
      }
    }
  },
  {
    name: "submit_review",
    description: "Submit reviewer verdict (approve or request_changes).",
    inputSchema: {
      type: "object",
      required: ["review_id", "verdict"],
      properties: {
        review_id: { type: "string" },
        verdict: { type: "string", enum: ["approve", "request_changes"] },
        comments: { type: "string" }
      }
    }
  },
  {
    name: "report_bug",
    description: "Report a bug with repro command through Bug Freshness Gate.",
    inputSchema: {
      type: "object",
      required: ["target_module", "title", "repro_command"],
      properties: {
        target_module: { type: "string" },
        title: { type: "string" },
        repro_command: { type: "string" },
        log: { type: "string" }
      }
    }
  },
  {
    name: "propose_contract_change",
    description: "Propose a shared contract change for consensus.",
    inputSchema: {
      type: "object",
      required: ["contract_path", "diff_summary", "rationale"],
      properties: {
        contract_path: { type: "string" },
        diff_summary: { type: "string" },
        rationale: { type: "string" },
        affected_modules: { type: "array", items: { type: "string" } }
      }
    }
  },
  {
    name: "run_verification",
    description: "Run hidden full-tree Shadow Verification for your changes.",
    inputSchema: {
      type: "object",
      properties: {
        mode: { type: "string", enum: ["unit", "integration", "build"] },
        command: { type: "string" },
        ticket_id: { type: "string" }
      }
    }
  },
  {
    name: "write_handoff",
    description: "Save handoff memory notes before exiting/suspending turn.",
    inputSchema: {
      type: "object",
      required: ["summary"],
      properties: {
        summary: { type: "string" },
        next_steps: { type: "array", items: { type: "string" } },
        open_questions: { type: "array", items: { type: "string" } }
      }
    }
  },
  {
    name: "signoff_qa",
    description: "QA or verification specialist signs off on the latest integrated revision (pass -> allow delivery; fail -> keep open/report bugs).",
    inputSchema: {
      type: "object",
      required: ["ticket_id", "passed", "summary"],
      properties: {
        ticket_id: { type: "string" },
        passed: { type: "boolean" },
        summary: { type: "string" },
        findings: { type: "string" }
      }
    }
  },
  {
    name: "escalate_to_human",
    description: "Escalate a decision to the human developer.",
    inputSchema: {
      type: "object",
      required: ["reason", "summary", "options"],
      properties: {
        reason: { type: "string" },
        summary: { type: "string" },
        options: { type: "array", items: { type: "string" } },
        recommended: { type: "string" },
        target_type: { type: "string", enum: ["run", "thread", "ticket", "agent"] },
        target_id: { type: "string" }
      }
    }
  }
];
var MCP_TOOL_NAMES2 = MCP_TOOL_DEFINITIONS.map((t) => t.name);

// ts/src/mcp/http-bridge.ts
function sendJson(res, statusCode, body) {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload)
  });
  res.end(payload);
}
function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
var McpHttpBridge = class {
  mcpServer;
  requestedPort;
  server = null;
  boundPort = null;
  constructor(mcpServer, port = 0) {
    this.mcpServer = mcpServer;
    this.requestedPort = port;
  }
  get endpointUrl() {
    if (this.boundPort === null) {
      throw new Error("McpHttpBridge has not been started");
    }
    return `http://127.0.0.1:${this.boundPort}/mcp`;
  }
  async start() {
    if (this.server && this.boundPort !== null) {
      return this.endpointUrl;
    }
    const server = http.createServer((req, res) => {
      void this.handleRequest(req, res);
    });
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(this.requestedPort, "127.0.0.1", () => {
        server.off("error", reject);
        resolve();
      });
    });
    const addr = server.address();
    if (!addr) {
      server.close();
      throw new Error("Failed to bind McpHttpBridge port");
    }
    this.server = server;
    this.boundPort = addr.port;
    return this.endpointUrl;
  }
  async stop() {
    if (!this.server) return;
    const srv = this.server;
    this.server = null;
    this.boundPort = null;
    await new Promise((resolve) => {
      srv.close(() => resolve());
    });
  }
  async handleRequest(req, res) {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (url.pathname !== "/mcp") {
      sendJson(res, 404, { error: "Not found" });
      return;
    }
    if (req.method === "GET") {
      res.writeHead(405);
      res.end();
      return;
    }
    if (req.method === "DELETE") {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.method !== "POST") {
      res.writeHead(405);
      res.end();
      return;
    }
    const authHdr = req.headers.authorization ?? "";
    let token = authHdr.startsWith("Bearer ") ? authHdr.slice("Bearer ".length).trim() : "";
    if (!token) {
      token = url.searchParams.get("token")?.trim() ?? "";
    }
    try {
      this.mcpServer.tokens.resolve(token);
    } catch (err) {
      if (err instanceof UnauthorizedTokenError) {
        sendJson(res, 401, { error: err.message });
        return;
      }
      throw err;
    }
    let payload;
    try {
      const raw = await readRequestBody(req);
      const parsed = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        sendJson(res, 400, {
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: "Invalid JSON payload" }
        });
        return;
      }
      payload = parsed;
    } catch {
      sendJson(res, 400, {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Invalid JSON payload" }
      });
      return;
    }
    const method = String(payload.method ?? "");
    const reqId = payload.id ?? null;
    const params = typeof payload.params === "object" && payload.params !== null ? payload.params : {};
    if (reqId === null && method.startsWith("notifications/")) {
      res.writeHead(202);
      res.end();
      return;
    }
    if (method === "initialize") {
      const proto = String(params.protocolVersion ?? "2025-03-26");
      sendJson(res, 200, {
        jsonrpc: "2.0",
        id: reqId,
        result: {
          protocolVersion: proto,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "ai-team-collaboration", version: "2.0.0" }
        }
      });
      return;
    }
    if (method === "ping") {
      sendJson(res, 200, { jsonrpc: "2.0", id: reqId, result: {} });
      return;
    }
    if (method === "tools/list") {
      sendJson(res, 200, {
        jsonrpc: "2.0",
        id: reqId,
        result: { tools: MCP_TOOL_DEFINITIONS }
      });
      return;
    }
    if (method === "tools/call") {
      const toolName = String(params.name ?? "");
      const args = typeof params.arguments === "object" && params.arguments !== null ? params.arguments : {};
      try {
        const resp = await this.mcpServer.callTool(token, toolName, args);
        sendJson(res, 200, {
          jsonrpc: "2.0",
          id: reqId,
          result: {
            content: [{ type: "text", text: JSON.stringify(resp) }],
            isError: !resp.ok
          }
        });
      } catch (err) {
        if (err instanceof ZodError || err instanceof AiTeamError) {
          sendJson(res, 200, {
            jsonrpc: "2.0",
            id: reqId,
            result: {
              content: [{ type: "text", text: JSON.stringify({ ok: false, error: err.message }) }],
              isError: true
            }
          });
          return;
        }
        sendJson(res, 500, {
          jsonrpc: "2.0",
          id: reqId,
          error: { code: -32603, message: String(err) }
        });
      }
      return;
    }
    sendJson(res, 200, {
      jsonrpc: "2.0",
      id: reqId,
      error: { code: -32601, message: `Method not found: ${method}` }
    });
  }
};

// ts/src/mcp/server.ts
var McpCollaborationServer = class {
  bus;
  tokens;
  constructor(options) {
    this.bus = options.bus;
    this.tokens = options.tokens;
  }
  /** Resolve caller identity strictly from `turnToken`, validate payload, and dispatch to bus. */
  async callTool(turnToken, toolName, argumentsObj) {
    const identity = this.tokens.resolve(turnToken);
    const callerId = identity.agentId;
    switch (toolName) {
      case "propose_plan": {
        const p = ProposePlanInputSchema.parse(argumentsObj);
        return this.bus.proposePlan({
          callerId,
          summary: p.summary,
          modules: p.modules,
          initialTickets: p.initial_tickets,
          verificationCommand: p.verification_command ?? void 0
        });
      }
      case "delegate": {
        const p = DelegateInputSchema.parse(argumentsObj);
        return this.bus.delegate({
          callerId,
          toAgent: p.to_agent,
          title: p.title,
          objective: p.objective,
          expectedArtifact: p.expected_artifact,
          priority: p.priority,
          moduleId: p.module_id
        });
      }
      case "ask": {
        const p = AskInputSchema.parse(argumentsObj);
        return this.bus.ask({
          callerId,
          toAgent: p.to_agent,
          question: p.question,
          threadId: p.thread_id
        });
      }
      case "reply": {
        const p = ReplyInputSchema.parse(argumentsObj);
        return this.bus.reply({
          callerId,
          threadId: p.thread_id,
          content: p.content,
          stance: p.stance,
          commitSha: p.commit_sha
        });
      }
      case "submit_work": {
        const p = SubmitWorkInputSchema.parse(argumentsObj);
        return this.bus.submitWork({
          callerId,
          ticketId: p.ticket_id,
          summary: p.summary,
          verificationRef: p.verification_ref,
          rationale: p.rationale
        });
      }
      case "request_review": {
        const p = RequestReviewInputSchema.parse(argumentsObj);
        return this.bus.requestReview({
          callerId,
          commitSha: p.commit_sha,
          summary: p.summary,
          ticketId: p.ticket_id
        });
      }
      case "submit_review": {
        const p = SubmitReviewInputSchema.parse(argumentsObj);
        return this.bus.submitReview({
          callerId,
          reviewId: p.review_id,
          verdict: p.verdict,
          comments: p.comments
        });
      }
      case "report_bug": {
        const p = ReportBugInputSchema.parse(argumentsObj);
        return this.bus.reportBug({
          callerId,
          targetModule: p.target_module,
          title: p.title,
          reproCommand: p.repro_command,
          log: p.log
        });
      }
      case "propose_contract_change": {
        const p = ProposeContractChangeInputSchema.parse(argumentsObj);
        return this.bus.proposeContractChange({
          callerId,
          contractPath: p.contract_path,
          diffSummary: p.diff_summary,
          rationale: p.rationale,
          affectedModules: p.affected_modules
        });
      }
      case "run_verification": {
        const p = RunVerificationInputSchema.parse(argumentsObj);
        return this.bus.runVerification({
          callerId,
          mode: p.mode,
          command: p.command,
          ticketId: p.ticket_id
        });
      }
      case "write_handoff": {
        const p = WriteHandoffInputSchema.parse(argumentsObj);
        return this.bus.writeHandoff({
          callerId,
          summary: p.summary,
          nextSteps: p.next_steps,
          openQuestions: p.open_questions
        });
      }
      case "signoff_qa": {
        const p = SignoffQaInputSchema.parse(argumentsObj);
        return this.bus.signoffQa({
          callerId,
          ticketId: p.ticket_id,
          passed: p.passed,
          summary: p.summary,
          findings: p.findings
        });
      }
      case "escalate_to_human": {
        const p = EscalateToHumanInputSchema.parse(argumentsObj);
        return this.bus.escalateToHuman({
          callerId,
          reason: p.reason,
          summary: p.summary,
          options: p.options,
          recommended: p.recommended,
          targetType: p.target_type,
          targetId: p.target_id
        });
      }
      default:
        throw new BusError(`Unknown MCP tool: ${toolName}`);
    }
  }
};

// ts/src/mcp/token-registry.ts
import { randomBytes } from "node:crypto";
var TurnTokenRegistry = class {
  defaultTtlMs;
  clockMs;
  tokens = /* @__PURE__ */ new Map();
  constructor(options) {
    this.defaultTtlMs = (options?.defaultTtlSeconds ?? 600) * 1e3;
    this.clockMs = options?.clockMs ?? (() => Date.now());
  }
  /** Mint a cryptographic random token bound strictly to `(runId, agentId, role)`. */
  issue(input) {
    const ttlMs = input.ttlSeconds !== void 0 ? input.ttlSeconds * 1e3 : this.defaultTtlMs;
    const token = randomBytes(32).toString("base64url");
    this.tokens.set(token, {
      runId: input.runId,
      agentId: input.agentId,
      role: input.role,
      expiresAtMs: this.clockMs() + ttlMs
    });
    return token;
  }
  /** Resolve a bearer/turn token to its bound TurnIdentity or throw UnauthorizedTokenError. */
  resolve(token) {
    if (!token) {
      throw new UnauthorizedTokenError("Missing MCP turn_token");
    }
    const cleaned = token.startsWith("Bearer ") ? token.slice("Bearer ".length).trim() : token.trim();
    const identity = this.tokens.get(cleaned);
    if (!identity) {
      throw new UnauthorizedTokenError("Unknown or revoked MCP turn_token");
    }
    if (this.clockMs() >= identity.expiresAtMs) {
      this.tokens.delete(cleaned);
      throw new UnauthorizedTokenError("Expired MCP turn_token");
    }
    return identity;
  }
  revoke(token) {
    const cleaned = token.startsWith("Bearer ") ? token.slice("Bearer ".length).trim() : token.trim();
    this.tokens.delete(cleaned);
  }
  revokeAllForAgent(agentId) {
    let removed = 0;
    for (const [tok, ident] of this.tokens.entries()) {
      if (ident.agentId === agentId) {
        this.tokens.delete(tok);
        removed += 1;
      }
    }
    return removed;
  }
};

// ts/src/scheduler/context-pack.ts
import fs13 from "node:fs";
import os5 from "node:os";
import path15 from "node:path";
var MAX_FAILURE_TAIL_LINES = 40;
var MAX_SKILL_CHARS = 3500;
function expandTilde(rawPath) {
  if (rawPath === "~") return os5.homedir();
  if (rawPath.startsWith("~/") || rawPath.startsWith("~\\")) {
    return path15.join(os5.homedir(), rawPath.slice(2));
  }
  return rawPath;
}
function loadEquippedSkills(skillRefs, repoRoot) {
  const loaded = [];
  for (const rawRef of skillRefs) {
    const cleaned = rawRef.trim();
    if (!cleaned) continue;
    const expanded = expandTilde(cleaned);
    const candidate = path15.isAbsolute(expanded) ? expanded : path15.resolve(repoRoot, expanded);
    let target = candidate;
    if (fs13.existsSync(candidate) && fs13.statSync(candidate).isDirectory()) {
      target = path15.join(candidate, "SKILL.md");
    }
    if (!fs13.existsSync(target) || !fs13.statSync(target).isFile()) {
      loaded.push([cleaned, `(Skill file not found at ${target})`]);
      continue;
    }
    try {
      let body = redactText(fs13.readFileSync(target, "utf8").trim());
      if (body.length > MAX_SKILL_CHARS) {
        body = `${body.slice(0, MAX_SKILL_CHARS)}
...[truncated]`;
      }
      const base = path15.basename(target).toLowerCase();
      const skillName = base === "skill.md" ? path15.basename(path15.dirname(target)) : path15.parse(target).name;
      loaded.push([skillName, body]);
    } catch (err) {
      loaded.push([cleaned, `(Failed to read skill: ${String(err)})`]);
    }
  }
  return loaded;
}
function tailLines(text, limit = MAX_FAILURE_TAIL_LINES) {
  const cleaned = redactText(text.trim());
  if (!cleaned) return "";
  const lines = cleaned.split(/\r?\n/);
  return (lines.length > limit ? lines.slice(-limit) : lines).join("\n");
}
var ContextPackAssembler = class {
  repoRoot;
  runId;
  store;
  runner;
  profile;
  customRoles;
  lastSeenEpoch = /* @__PURE__ */ new Map();
  constructor(options) {
    this.repoRoot = path15.resolve(options.repoRoot);
    this.runId = options.runId;
    this.store = options.store;
    this.runner = options.runner ?? new GitRunner();
    this.profile = options.profile;
    this.customRoles = options.profile?.custom_roles ?? options.customRoles ?? [];
  }
  resolveCustomCharter(agentId, role) {
    for (const cr of this.customRoles) {
      if (agentId.startsWith(`${cr.role_id}-`)) {
        return { title: cr.title, instructions: cr.responsibility };
      }
    }
    if (role === "architect" && this.customRoles.length > 0) {
      const roster = this.customRoles.map((cr) => `${cr.role_id}-1..${cr.count} (${cr.title}, stage=${cr.stage}): ${cr.responsibility}`).join("; ");
      return {
        title: "Architect (with custom specialists)",
        instructions: `Additional specialist roles available for delegation: ${roster}`
      };
    }
    return { title: "", instructions: "" };
  }
  readHandoff(agentId) {
    const filePath = path15.join(this.repoRoot, RUNTIME_DIR_NAME, "handoffs", `${agentId}.md`);
    if (!fs13.existsSync(filePath)) return "";
    return fs13.readFileSync(filePath, "utf8");
  }
  async assemble(agentId, turnToken) {
    const run = this.store.getRun(this.runId);
    const agent = this.store.getAgent(agentId);
    const latestRev = this.store.getLatestRevision(this.runId);
    const revId = latestRev?.revId ?? 0;
    const integrationSha = await this.runner.revParse(
      this.repoRoot,
      `refs/heads/${run.integrationBranch}`
    );
    const prevEpoch = this.lastSeenEpoch.get(agentId);
    const contractEpochChanged = prevEpoch !== void 0 && prevEpoch !== run.contractEpoch;
    this.lastSeenEpoch.set(agentId, run.contractEpoch);
    const handoffNotes = this.readHandoff(agentId);
    const unreadMessages = this.store.listUnreadMessages(this.runId, agentId);
    const relatedThreadIds = [...new Set(unreadMessages.map((m) => m.threadId))];
    const threadHistories = [];
    const humanDirectives = [];
    for (const tid of relatedThreadIds) {
      const thread = this.store.getThread(tid);
      const allMsgs = this.store.listThreadMessages(tid);
      const foldedEarlierCount = Math.max(0, allMsgs.length - MAX_THREAD_HISTORY_MESSAGES);
      const recentMessages = allMsgs.slice(-MAX_THREAD_HISTORY_MESSAGES);
      threadHistories.push({
        threadId: thread.threadId,
        topic: thread.topic,
        state: thread.state,
        debateRound: thread.debateRound,
        maxRounds: thread.maxRounds,
        foldedEarlierCount,
        recentMessages
      });
      for (const msg of recentMessages) {
        if (msg.senderId === "human") {
          humanDirectives.push(msg.content);
        }
      }
    }
    const allTickets = this.store.listTickets(this.runId, agentId);
    const activeTickets = allTickets.filter((t) => !TERMINAL_TICKET_STATES.has(t.state));
    let failureTail = "";
    for (let i = activeTickets.length - 1; i >= 0; i -= 1) {
      const t = activeTickets[i];
      if (t.humanGuidance) {
        humanDirectives.push(t.humanGuidance);
      }
      if (!failureTail && t.lastFailureLog) {
        failureTail = tailLines(t.lastFailureLog);
      }
    }
    const charter = this.resolveCustomCharter(agent.agentId, agent.role);
    let roleInstructions = charter.instructions;
    let loadout = RoleLoadoutSchema.parse({});
    let equippedMcpServers = [];
    if (this.profile) {
      const resolved = resolveLoadoutForAgent(this.profile, agent.agentId, agent.role);
      loadout = resolved.loadout;
      equippedMcpServers = resolved.equippedMcps.map((m) => m.server_id);
    }
    if (loadout.custom_instructions.trim()) {
      roleInstructions = roleInstructions ? `${roleInstructions}
${loadout.custom_instructions.trim()}` : loadout.custom_instructions.trim();
    }
    const equippedSkills = loadout.skills.length > 0 ? loadEquippedSkills(loadout.skills, this.repoRoot) : [];
    return {
      runId: this.runId,
      goal: run.goal,
      agentId: agent.agentId,
      role: agent.role,
      roleTitle: charter.title,
      roleInstructions,
      moduleId: agent.moduleId,
      turnToken,
      nativeSessionId: agent.nativeSessionId,
      writeScope: agent.writeScope,
      readContracts: agent.readContracts,
      frozenPaths: defaultFrozenPathsForRole(agent.role),
      equippedMcpServers,
      equippedSkills,
      requiredToolPrefixes: loadout.required_tool_prefixes,
      integrationRevId: revId,
      integrationSha,
      contractEpoch: run.contractEpoch,
      contractEpochChanged,
      handoffNotes,
      unreadMessages,
      threadHistories,
      activeTickets,
      lastFailureLogTail: failureTail,
      humanDirective: [...new Set(humanDirectives)].join("\n")
    };
  }
};

// ts/src/scheduler/timeline.ts
function renderWhiteboxTimelineMarkdown(store, runId) {
  const run = store.getRun(runId);
  const agents = store.listAgents(runId);
  const modules = store.listModules(runId);
  const threads = store.listThreads(runId);
  const decisions = store.listOpenDecisions(runId);
  const revisions = store.listRevisions(runId);
  const lines = [
    `# AI Team \u5B9E\u65F6\u534F\u4F5C\u767D\u76D2\u65F6\u95F4\u7EBF (${run.runId})`,
    "",
    `- **\u76EE\u6807**: ${run.goal}`,
    `- **\u72B6\u6001**: \`${run.status}\` | **\u5951\u7EA6\u4EE3\u9645**: v${run.contractEpoch} | **\u96C6\u6210\u5206\u652F**: \`${run.integrationBranch}\``,
    `- **\u7D2F\u8BA1\u6D88\u8017**: ${run.totalTokens} tokens / $${run.totalCostUsd.toFixed(4)}`,
    "",
    "## \u6210\u5458\u4E0E\u8FB9\u754C"
  ];
  for (const ag of agents) {
    lines.push(
      `- \`${ag.agentId}\` (${ag.role}, state=\`${ag.state}\`, module=\`${ag.moduleId ?? "global"}\`, scope=\`${ag.writeScope.join(", ") || "read-only"}\`)`
    );
  }
  if (modules.length > 0) {
    lines.push("", "## \u6A21\u5757\u5212\u5206");
    for (const m of modules) {
      lines.push(
        `- **${m.moduleId}** (${m.name}): write=\`${m.writeScope.join(", ")}\`, contracts=\`${m.contractPaths.join(", ") || "-"}\``
      );
    }
  }
  if (decisions.length > 0) {
    lines.push("", "## \u5F85\u4EBA\u7C7B\u62CD\u677F\u4E8B\u9879");
    for (const d of decisions) {
      lines.push(
        `- **[${d.decisionId}]** (${d.triggerReason}) ${d.title}: ${d.summary} | \u9009\u9879: ${d.options.join(" / ")}`
      );
    }
  }
  lines.push("", "## \u5B9E\u65F6\u8BA8\u8BBA\u4E32");
  if (threads.length === 0) {
    lines.push("\uFF08\u6682\u65E0\u8BA8\u8BBA\u8BB0\u5F55\uFF09");
  }
  for (const th of threads) {
    lines.push(
      `### [${th.threadId}] ${th.topic} (\`${th.state}\`, round ${th.debateRound}/${th.maxRounds})`
    );
    const msgs = store.listThreadMessages(th.threadId);
    for (const m of msgs) {
      const stance = m.stance ? `/${m.stance}` : "";
      lines.push(`- **${m.senderId}** (v${m.basedOnRevId}, ${m.kind}${stance}): ${m.content}`);
    }
  }
  if (revisions.length > 0) {
    lines.push("", "## \u5DF2\u5408\u5165\u7248\u672C");
    for (const r of revisions) {
      lines.push(`- **v${r.revId}** \`${r.gitSha.slice(0, 8)}\` (${r.sourceAgentId ?? "system"}): ${r.summary}`);
    }
  }
  return `${lines.join("\n")}
`;
}

// ts/src/scheduler/wakeup-scheduler.ts
import { randomUUID as randomUUID6 } from "node:crypto";
import path16 from "node:path";
var AsyncSemaphore = class {
  available;
  waiters = [];
  constructor(maxConcurrent) {
    this.available = Math.max(1, maxConcurrent);
  }
  async acquire() {
    if (this.available > 0) {
      this.available -= 1;
      return;
    }
    await new Promise((resolve) => {
      this.waiters.push(resolve);
    });
  }
  release() {
    const next = this.waiters.shift();
    if (next) {
      next();
    } else {
      this.available += 1;
    }
  }
};
var WakeupScheduler = class {
  repoRoot;
  runId;
  store;
  profile;
  bus;
  tokens;
  adapter;
  worktrees;
  mergeGate;
  verificationCommand;
  mcpEndpoint;
  runner;
  extraMcpResolver;
  onStateChange;
  onLiveEvent;
  assembler;
  semaphore;
  pendingWakes = [];
  inFlight = /* @__PURE__ */ new Set();
  activeTokens = /* @__PURE__ */ new Set();
  rewakeAfterTurn = /* @__PURE__ */ new Set();
  mergeDirty = false;
  eventHistory = [];
  stallAlertedTickets = /* @__PURE__ */ new Set();
  missingToolStrikes = /* @__PURE__ */ new Map();
  constructor(options) {
    this.repoRoot = path16.resolve(options.repoRoot);
    this.runId = options.runId;
    this.store = options.store;
    this.profile = options.profile;
    this.bus = options.bus;
    this.tokens = options.tokens;
    this.adapter = options.adapter;
    this.worktrees = options.worktrees;
    this.mergeGate = options.mergeGate;
    this.verificationCommand = options.verificationCommand ?? ["npm", "test"];
    this.mcpEndpoint = options.mcpEndpoint ?? "in-process://mcp";
    this.runner = options.runner ?? options.worktrees.runner;
    this.extraMcpResolver = options.extraMcpResolver;
    this.onStateChange = options.onStateChange;
    this.onLiveEvent = options.onLiveEvent;
    this.assembler = new ContextPackAssembler({
      repoRoot: this.repoRoot,
      runId: this.runId,
      store: this.store,
      runner: this.runner,
      profile: this.profile
    });
    this.semaphore = new AsyncSemaphore(this.profile.policy.max_concurrent_agents);
    this.bus.setWakeCallback((aid, reason) => this.enqueueWake(aid, reason));
    this.bus.setMergeTrigger(() => this.requestMergeDrain());
  }
  get recordedEvents() {
    return [...this.eventHistory];
  }
  emitChange() {
    this.onStateChange?.();
  }
  enqueueWake(agentId, _reason = "") {
    if (this.inFlight.has(agentId)) {
      this.rewakeAfterTurn.add(agentId);
      return;
    }
    if (!this.pendingWakes.includes(agentId)) {
      this.pendingWakes.push(agentId);
    }
  }
  requestMergeDrain() {
    this.mergeDirty = true;
  }
  async cancelAllActiveTurns() {
    this.pendingWakes.length = 0;
    this.rewakeAfterTurn.clear();
    const tokens = [...this.activeTokens];
    await Promise.all(tokens.map((tok) => this.adapter.cancel(tok)));
  }
  enforceBudgetGuard() {
    const run = this.store.getRun(this.runId);
    if (!isBudgetExceeded(run.totalCostUsd, this.profile.policy.budget_limit_usd)) {
      return true;
    }
    if (run.status !== "paused") {
      this.store.updateRunStatus(this.runId, "paused", "scheduler");
      const openDecisions = this.store.listOpenDecisions(this.runId);
      if (!openDecisions.some((d) => d.triggerReason === "budget_exceeded")) {
        this.store.createHumanDecision({
          decisionId: `D-${randomUUID6().replace(/-/g, "").slice(0, 8)}`,
          runId: this.runId,
          triggerReason: "budget_exceeded",
          targetType: "run",
          targetId: this.runId,
          title: `Budget limit reached ($${run.totalCostUsd.toFixed(2)})`,
          summary: `Accumulated cost $${run.totalCostUsd.toFixed(2)} reached configured limit $${this.profile.policy.budget_limit_usd.toFixed(2)}.`,
          options: ["raise_budget_and_resume", "stop_run"],
          evidence: {
            total_cost_usd: run.totalCostUsd,
            total_tokens: run.totalTokens,
            budget_limit_usd: this.profile.policy.budget_limit_usd
          },
          actor: "scheduler"
        });
      }
    }
    return false;
  }
  async runSingleTurn(agentId) {
    if (this.inFlight.has(agentId)) {
      this.rewakeAfterTurn.add(agentId);
      return false;
    }
    const run = this.store.getRun(this.runId);
    if (run.status !== "running") return false;
    if (!this.enforceBudgetGuard()) return false;
    let agent = this.store.getAgent(agentId);
    if (agent.state !== "Idle") return false;
    this.inFlight.add(agentId);
    const turnToken = this.tokens.issue({
      runId: this.runId,
      agentId: agent.agentId,
      role: agent.role,
      ttlSeconds: this.profile.policy.turn_timeout_seconds + 60
    });
    this.activeTokens.add(turnToken);
    try {
      await this.semaphore.acquire();
      try {
        const wtPath = agent.worktreePath ?? this.repoRoot;
        const latestRev = this.store.getLatestRevision(this.runId);
        const revId = latestRev?.revId ?? 0;
        const integrationSha = await this.runner.revParse(
          this.repoRoot,
          `refs/heads/${run.integrationBranch}`
        );
        if (agent.worktreePath && agent.branchName) {
          const { syncedCleanly, conflictFiles } = await this.worktrees.syncWorktreeToIntegration(wtPath, integrationSha);
          if (syncedCleanly) {
            const headSha = await this.runner.revParse(wtPath, "HEAD");
            agent = this.store.updateAgentWorkspace(agentId, {
              worktreePath: agent.worktreePath,
              branchName: agent.branchName,
              currentRevId: revId,
              lastGreenSha: headSha,
              actor: "scheduler"
            });
          } else {
            this.store.recordEvent(this.runId, "SyncConflictDetected", "scheduler", {
              agentId,
              revId,
              payload: { conflict_files: [...conflictFiles] }
            });
          }
        }
        validateAgentTransition(agent.state, "Working");
        this.store.setAgentTurnState(agentId, {
          state: "Working",
          activeRunToken: turnToken,
          expectedVersion: agent.version,
          actor: "scheduler"
        });
        this.emitChange();
        const ctx = await this.assembler.assemble(agentId, turnToken);
        if (ctx.unreadMessages.length > 0) {
          this.store.markMessagesRead(
            this.runId,
            ctx.unreadMessages.map((m) => m.msgId),
            "scheduler"
          );
        }
        const { loadout, equippedMcps } = resolveLoadoutForAgent(
          this.profile,
          agentId,
          agent.role,
          agent.moduleId
        );
        const resolvedMcps = this.extraMcpResolver ? this.extraMcpResolver(loadout.mcp_servers, this.profile.mcp_registry) : equippedMcps;
        const policy = {
          worktreeRoot: wtPath,
          writeScope: agent.writeScope,
          readContracts: agent.readContracts,
          frozenPaths: defaultFrozenPathsForRole(agent.role),
          disableNativeSubagents: true,
          turnTimeoutSeconds: this.profile.policy.turn_timeout_seconds,
          extraMcpServers: resolvedMcps,
          enabledHostPlugins: loadout.enabled_plugins,
          disabledHostPlugins: loadout.disabled_plugins,
          requiredToolPrefixes: loadout.required_tool_prefixes,
          reasoningEffort: this.profile.models.role_reasoning_effort[agent.role] ?? null
        };
        let turnTokens = 0;
        let turnCost = 0;
        let capturedSessionId = null;
        const observedTools = [];
        const timeoutMs = this.profile.policy.turn_timeout_seconds * 1e3;
        let timedOut = false;
        const consumeTurn = async () => {
          for await (const ev of this.adapter.startTurn(ctx, wtPath, this.mcpEndpoint, policy)) {
            if (timedOut) break;
            this.eventHistory.push([agentId, ev]);
            this.onLiveEvent?.(agentId, ev);
            if (ev.kind === "tool_call") {
              observedTools.push(String(ev.data.tool ?? ev.summary));
            }
            if (ev.kind === "usage") {
              turnTokens += ev.tokens;
              turnCost += ev.costUsd;
            }
            const sidVal = ev.data.native_session_id;
            if (typeof sidVal === "string" && sidVal.length > 0) {
              capturedSessionId = sidVal;
            }
          }
        };
        let timer;
        try {
          await Promise.race([
            consumeTurn(),
            new Promise((_, reject) => {
              timer = setTimeout(() => {
                timedOut = true;
                reject(new Error("TURN_TIMEOUT"));
              }, timeoutMs);
            })
          ]);
        } catch (err) {
          if (timedOut || err instanceof Error && err.message === "TURN_TIMEOUT") {
            await this.adapter.cancel(turnToken);
            const current2 = this.store.getAgent(agentId);
            if (current2.state === "Working") {
              validateAgentTransition(current2.state, "Error");
              this.store.setAgentTurnState(agentId, {
                state: "Error",
                activeRunToken: null,
                actor: "scheduler"
              });
            }
            this.store.recordEvent(this.runId, "TurnTimeout", "scheduler", {
              agentId,
              payload: { timeout_seconds: this.profile.policy.turn_timeout_seconds }
            });
            return false;
          }
          throw err;
        } finally {
          if (timer !== void 0) clearTimeout(timer);
        }
        if (capturedSessionId && capturedSessionId !== agent.nativeSessionId) {
          this.store.updateAgentNativeSessionId(agentId, capturedSessionId, "scheduler");
        }
        if (turnTokens > 0 || turnCost > 0) {
          this.store.addRunUsage(this.runId, turnTokens, turnCost, "scheduler");
          this.enforceBudgetGuard();
        }
        let current = this.store.getAgent(agentId);
        if (current.state === "Working" && policy.requiredToolPrefixes.length > 0) {
          const loweredObs = observedTools.map((t) => t.toLowerCase());
          const missing = policy.requiredToolPrefixes.filter(
            (req) => !loweredObs.some((obs) => obs.includes(req.toLowerCase()))
          );
          if (missing.length > 0) {
            const strikes = (this.missingToolStrikes.get(agentId) ?? 0) + 1;
            this.missingToolStrikes.set(agentId, strikes);
            this.store.recordEvent(this.runId, "RequiredToolMissing", "scheduler", {
              agentId,
              payload: { missing_prefixes: missing, observed_tools: observedTools, strike: strikes }
            });
            if (strikes >= 2) {
              validateAgentTransition(current.state, "Blocked_Human");
              this.store.setAgentTurnState(agentId, {
                state: "Blocked_Human",
                activeRunToken: null,
                actor: "scheduler"
              });
              this.store.createHumanDecision({
                decisionId: `D-TOOL-${randomUUID6().replace(/-/g, "").slice(0, 6)}`,
                runId: this.runId,
                triggerReason: "scope_violation",
                targetType: "agent",
                targetId: agentId,
                title: `Agent ${agentId} skipped mandatory tool(s)`,
                summary: `Role loadout requires calling [${missing.join(", ")}], but observed tool calls were [${observedTools.join(", ") || "(none)"}].`,
                options: ["retry_with_guidance", "waive_tool_gate"],
                evidence: { missing_prefixes: missing, observed_tools: observedTools },
                actor: "scheduler"
              });
              this.emitChange();
              return false;
            }
            this.rewakeAfterTurn.add(agentId);
          } else {
            this.missingToolStrikes.delete(agentId);
          }
        }
        current = this.store.getAgent(agentId);
        if (current.state === "Working") {
          validateAgentTransition(current.state, "Idle");
          this.store.setAgentTurnState(agentId, {
            state: "Idle",
            activeRunToken: null,
            actor: "scheduler"
          });
        } else if (current.activeRunToken !== null) {
          this.store.setAgentTurnState(agentId, {
            state: current.state,
            activeRunToken: null,
            actor: "scheduler"
          });
        }
        this.emitChange();
        return true;
      } finally {
        this.semaphore.release();
      }
    } finally {
      this.activeTokens.delete(turnToken);
      this.tokens.revoke(turnToken);
      this.inFlight.delete(agentId);
      if (this.rewakeAfterTurn.has(agentId)) {
        this.rewakeAfterTurn.delete(agentId);
        if (!this.pendingWakes.includes(agentId)) {
          this.pendingWakes.push(agentId);
        }
      }
    }
  }
  async drainMergeQueue() {
    if (!this.mergeGate) {
      this.mergeDirty = false;
      return [];
    }
    const outcomes = [];
    const effectiveCmd = this.bus.getDefaultVerificationCommand() ?? this.verificationCommand;
    while (true) {
      const outcome = await this.mergeGate.processNext(this.runId, {
        verificationCommand: effectiveCmd,
        timeoutSeconds: this.profile.policy.turn_timeout_seconds
      });
      if (!outcome) break;
      outcomes.push(outcome);
      this.emitChange();
      if (outcome.status === "rejected" || outcome.status === "stale") {
        const ticket = this.store.getTicket(outcome.ticketId);
        this.enqueueWake(ticket.assigneeAgentId, `merge_${outcome.status}`);
      }
    }
    this.mergeDirty = false;
    return outcomes;
  }
  async runUntilIdle(maxCycles = 50) {
    const allMerges = [];
    for (let cycle = 0; cycle < maxCycles; cycle += 1) {
      if (this.mergeDirty) {
        allMerges.push(...await this.drainMergeQueue());
      }
      if (this.pendingWakes.length === 0) {
        if (!this.mergeDirty) break;
        continue;
      }
      const batch = [...this.pendingWakes];
      this.pendingWakes.length = 0;
      await Promise.all(batch.map((aid) => this.runSingleTurn(aid)));
      if (this.mergeDirty) {
        allMerges.push(...await this.drainMergeQueue());
      }
    }
    return allMerges;
  }
  checkStalledTickets(now = /* @__PURE__ */ new Date()) {
    const thresholdMs = this.profile.policy.turn_timeout_seconds * 2 * 1e3;
    const tickets = this.store.listTickets(this.runId);
    const agents = new Map(this.store.listAgents(this.runId).map((a) => [a.agentId, a]));
    const stalled = [];
    for (const ticket of tickets) {
      if (ticket.state !== "In_Progress") continue;
      const updatedMs = Date.parse(ticket.updatedAt);
      if (Number.isNaN(updatedMs) || now.getTime() - updatedMs < thresholdMs) continue;
      const owner = agents.get(ticket.assigneeAgentId);
      if (!owner || owner.activeRunToken !== null) continue;
      const waits = this.store.listAgentActiveWaits(this.runId, owner.agentId);
      if (waits.length > 0) continue;
      stalled.push(ticket.ticketId);
      if (!this.stallAlertedTickets.has(ticket.ticketId)) {
        this.stallAlertedTickets.add(ticket.ticketId);
        this.store.recordEvent(this.runId, "StallAlerted", "scheduler", {
          agentId: owner.agentId,
          payload: { ticket_id: ticket.ticketId }
        });
        const architect = [...agents.values()].find((a) => a.role === "architect");
        if (architect) {
          this.enqueueWake(architect.agentId, `stall:${ticket.ticketId}`);
        }
      } else {
        this.store.createHumanDecision({
          decisionId: `D-${randomUUID6().replace(/-/g, "").slice(0, 8)}`,
          runId: this.runId,
          triggerReason: "agent_escalated",
          targetType: "ticket",
          targetId: ticket.ticketId,
          title: `Stalled ticket ${ticket.ticketId}`,
          summary: `Ticket ${ticket.ticketId} remained stalled after watchdog reminder.`,
          options: ["wake_owner", "cancel_ticket"],
          evidence: { ticket_id: ticket.ticketId, owner: owner.agentId },
          actor: "scheduler"
        });
      }
    }
    return stalled;
  }
};

// ts/src/storage/database.ts
import fs14 from "node:fs";
import path17 from "node:path";
import { DatabaseSync } from "node:sqlite";

// ts/src/storage/schema.ts
var SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS runs (
    run_id              TEXT PRIMARY KEY,
    goal                TEXT NOT NULL,
    repo_root           TEXT NOT NULL,
    source_branch       TEXT NOT NULL,
    source_head_sha     TEXT NOT NULL,
    integration_branch  TEXT NOT NULL DEFAULT 'team/integration',
    status              TEXT NOT NULL CHECK (status IN (
                            'bootstrapping','awaiting_plan','running','paused',
                            'awaiting_delivery','delivered','stopped','failed'
                        )),
    contract_epoch      INTEGER NOT NULL DEFAULT 1,
    profile_snapshot    TEXT NOT NULL,
    total_cost_usd      REAL NOT NULL DEFAULT 0.0,
    total_tokens        INTEGER NOT NULL DEFAULT 0,
    created_at          TEXT NOT NULL,
    updated_at          TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_single_active_run ON runs(repo_root)
    WHERE status IN ('bootstrapping','awaiting_plan','running','paused','awaiting_delivery');

CREATE TABLE IF NOT EXISTS revisions (
    rev_id              INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    git_sha             TEXT NOT NULL,
    parent_sha          TEXT,
    contract_epoch      INTEGER NOT NULL,
    source_ticket_id    TEXT,
    source_agent_id     TEXT,
    module_id           TEXT,
    summary             TEXT NOT NULL,
    rationale           TEXT NOT NULL DEFAULT '',
    fixed_bug_ids_json  TEXT NOT NULL DEFAULT '[]',
    files_changed_json  TEXT NOT NULL DEFAULT '[]',
    diff_stat           TEXT NOT NULL DEFAULT '',
    created_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS modules (
    module_id           TEXT NOT NULL,
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    name                TEXT NOT NULL,
    write_scope_json    TEXT NOT NULL,
    contract_paths_json TEXT NOT NULL,
    depends_on_json     TEXT NOT NULL DEFAULT '[]',
    PRIMARY KEY (run_id, module_id)
);

CREATE TABLE IF NOT EXISTS agents (
    agent_id            TEXT PRIMARY KEY,
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    role                TEXT NOT NULL CHECK (role IN ('architect','developer','qa','reviewer','bugfix')),
    module_id           TEXT,
    slot_id             TEXT NOT NULL,
    state               TEXT NOT NULL CHECK (state IN ('Idle','Working','Waiting','Blocked_Human','Paused','Error')),
    worktree_path       TEXT,
    branch_name         TEXT,
    current_rev_id      INTEGER NOT NULL DEFAULT 0,
    last_green_sha      TEXT,
    native_session_id   TEXT,
    active_run_token    TEXT,
    write_scope_json    TEXT NOT NULL DEFAULT '[]',
    read_contracts_json TEXT NOT NULL DEFAULT '[]',
    version             INTEGER NOT NULL DEFAULT 0,
    updated_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tickets (
    ticket_id           TEXT PRIMARY KEY,
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    kind                TEXT NOT NULL CHECK (kind IN ('plan','feature','bug','contract_change','review','scope_grant')),
    title               TEXT NOT NULL,
    objective           TEXT NOT NULL,
    module_id           TEXT,
    creator_agent_id    TEXT NOT NULL,
    assignee_agent_id   TEXT NOT NULL,
    state               TEXT NOT NULL CHECK (state IN (
                            'Open','In_Progress','Waiting','In_Review','Queued_Merge',
                            'Merged','Auto_Closed_Stale','Blocked_Human','Cancelled'
                        )),
    based_on_rev_id     INTEGER NOT NULL,
    based_on_sha        TEXT NOT NULL,
    contract_epoch      INTEGER NOT NULL,
    repro_command       TEXT,
    consecutive_fails   INTEGER NOT NULL DEFAULT 0,
    last_failure_log    TEXT NOT NULL DEFAULT '',
    human_guidance      TEXT NOT NULL DEFAULT '',
    candidate_sha       TEXT,
    version             INTEGER NOT NULL DEFAULT 0,
    created_at          TEXT NOT NULL,
    updated_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS threads (
    thread_id           TEXT PRIMARY KEY,
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    kind                TEXT NOT NULL CHECK (kind IN ('question','debate','contract_consensus','review')),
    topic               TEXT NOT NULL,
    related_ticket_id   TEXT,
    state               TEXT NOT NULL CHECK (state IN ('Open','Consensus','Escalated_Human','Resolved_Human','Closed')),
    debate_round        INTEGER NOT NULL DEFAULT 0,
    max_rounds          INTEGER NOT NULL,
    required_voters_json TEXT NOT NULL DEFAULT '[]',
    votes_json          TEXT NOT NULL DEFAULT '{}',
    created_at          TEXT NOT NULL,
    updated_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
    msg_id              INTEGER PRIMARY KEY AUTOINCREMENT,
    thread_id           TEXT NOT NULL REFERENCES threads(thread_id),
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    sender_id           TEXT NOT NULL,
    recipient_id        TEXT,
    kind                TEXT NOT NULL CHECK (kind IN ('delegate','ask','reply','review','bug','contract','human_interject','system')),
    stance              TEXT CHECK (stance IN ('neutral','proposal','agree','disagree')),
    content             TEXT NOT NULL,
    based_on_rev_id     INTEGER NOT NULL,
    commit_sha          TEXT,
    is_read             INTEGER NOT NULL DEFAULT 0,
    created_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS wait_edges (
    edge_id             INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    waiter_agent_id     TEXT NOT NULL REFERENCES agents(agent_id),
    target_agent_id     TEXT NOT NULL REFERENCES agents(agent_id),
    thread_id           TEXT NOT NULL REFERENCES threads(thread_id),
    state               TEXT NOT NULL CHECK (state IN ('active','resolved','deadlocked','cancelled')),
    created_at          TEXT NOT NULL,
    resolved_at         TEXT,
    CHECK (waiter_agent_id != target_agent_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_active_wait_edge ON wait_edges(run_id, waiter_agent_id, target_agent_id, thread_id)
    WHERE state = 'active';

CREATE TABLE IF NOT EXISTS merge_queue (
    queue_id            INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    ticket_id           TEXT NOT NULL REFERENCES tickets(ticket_id),
    agent_id            TEXT NOT NULL REFERENCES agents(agent_id),
    branch_name         TEXT NOT NULL,
    candidate_sha       TEXT NOT NULL,
    based_on_rev_id     INTEGER NOT NULL,
    contract_epoch      INTEGER NOT NULL,
    status              TEXT NOT NULL CHECK (status IN ('queued','verifying','merging','merged','rejected','stale','cancelled')),
    priority            INTEGER NOT NULL DEFAULT 0,
    attempt_count       INTEGER NOT NULL DEFAULT 0,
    merged_rev_id       INTEGER,
    last_error          TEXT,
    enqueued_at         TEXT NOT NULL,
    finished_at         TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_single_active_merge ON merge_queue(run_id)
    WHERE status IN ('verifying','merging');

CREATE TABLE IF NOT EXISTS human_decisions (
    decision_id         TEXT PRIMARY KEY,
    run_id              TEXT NOT NULL REFERENCES runs(run_id),
    trigger_reason      TEXT NOT NULL CHECK (trigger_reason IN (
                            'plan_approval','debate_exceeded','fix_retries_exceeded',
                            'deadlock_detected','scope_violation','budget_exceeded',
                            'agent_escalated','delivery_approval'
                        )),
    target_type         TEXT NOT NULL CHECK (target_type IN ('run','thread','ticket','agent')),
    target_id           TEXT NOT NULL,
    status              TEXT NOT NULL CHECK (status IN ('open','resolved','cancelled')),
    title               TEXT NOT NULL,
    summary             TEXT NOT NULL,
    evidence_json       TEXT NOT NULL DEFAULT '{}',
    options_json        TEXT NOT NULL,
    chosen_option       TEXT,
    human_guidance      TEXT,
    created_at          TEXT NOT NULL,
    resolved_at         TEXT
);

CREATE TABLE IF NOT EXISTS event_log (
    seq                 INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id              TEXT NOT NULL,
    event_type          TEXT NOT NULL,
    actor               TEXT NOT NULL,
    agent_id            TEXT,
    rev_id              INTEGER,
    payload_json        TEXT NOT NULL DEFAULT '{}',
    created_at          TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_event_log_run_seq ON event_log(run_id, seq);
`;

// ts/src/storage/database.ts
var Database = class {
  dbPath;
  conn = null;
  inTransaction = false;
  constructor(dbPath) {
    this.dbPath = dbPath;
  }
  connect() {
    if (this.conn !== null) {
      return;
    }
    if (this.dbPath !== ":memory:") {
      fs14.mkdirSync(path17.dirname(this.dbPath), { recursive: true });
    }
    let conn = null;
    try {
      conn = new DatabaseSync(this.dbPath);
      conn.exec("PRAGMA journal_mode = WAL;");
      conn.exec("PRAGMA synchronous = NORMAL;");
      conn.exec("PRAGMA busy_timeout = 5000;");
      conn.exec("PRAGMA foreign_keys = ON;");
      conn.exec(SCHEMA_SQL);
      conn.exec("PRAGMA foreign_keys = ON;");
    } catch (err) {
      if (conn !== null) {
        try {
          conn.close();
        } catch {
        }
      }
      throw new StorageError(`Failed to initialize SQLite database: ${String(err)}`);
    }
    this.conn = conn;
  }
  close() {
    if (this.conn === null) {
      return;
    }
    const conn = this.conn;
    this.conn = null;
    this.inTransaction = false;
    conn.close();
  }
  requireConn() {
    if (this.conn === null) {
      throw new StorageError("Database is not connected");
    }
    return this.conn;
  }
  getPragma(pragmaName) {
    const conn = this.requireConn();
    const row = conn.prepare(`PRAGMA ${pragmaName};`).get();
    if (!row) {
      return "";
    }
    const firstValue = Object.values(row)[0];
    return firstValue === void 0 || firstValue === null ? "" : String(firstValue);
  }
  /** Execute `fn` inside a `BEGIN IMMEDIATE` atomic transaction with guaranteed rollback on throw. */
  immediateTransaction(fn) {
    const conn = this.requireConn();
    if (this.inTransaction) {
      throw new StorageError("Nested immediateTransaction calls are not permitted");
    }
    this.inTransaction = true;
    conn.exec("BEGIN IMMEDIATE;");
    try {
      const result = fn(conn);
      conn.exec("COMMIT;");
      return result;
    } catch (err) {
      try {
        conn.exec("ROLLBACK;");
      } catch {
      }
      throw err;
    } finally {
      this.inTransaction = false;
    }
  }
};

// ts/src/storage/lock.ts
import { randomUUID as randomUUID7 } from "node:crypto";
import fs15 from "node:fs";
import path18 from "node:path";
function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) {
    return false;
  }
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = err.code;
    return code === "EPERM";
  }
}
var RuntimeLock = class {
  lockPath;
  fd = null;
  token = null;
  constructor(lockPath) {
    this.lockPath = lockPath;
  }
  get isLocked() {
    return this.fd !== null;
  }
  acquire() {
    if (this.fd !== null) {
      return;
    }
    fs15.mkdirSync(path18.dirname(this.lockPath), { recursive: true });
    const token = randomUUID7();
    const payload = {
      pid: process.pid,
      token,
      acquiredAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const fd = fs15.openSync(this.lockPath, "wx", 384);
        try {
          fs15.writeFileSync(fd, JSON.stringify(payload), { encoding: "utf8" });
          fs15.fsyncSync(fd);
        } catch (writeErr) {
          fs15.closeSync(fd);
          this.safeUnlink();
          throw writeErr;
        }
        this.fd = fd;
        this.token = token;
        return;
      } catch (err) {
        if (err.code !== "EEXIST") {
          throw new InstanceLockError(
            `Failed to acquire runtime lock ${this.lockPath}: ${String(err)}`
          );
        }
        if (attempt === 0 && this.tryReclaimStaleLock()) {
          continue;
        }
        throw new InstanceLockError(`Runtime lock already held: ${this.lockPath}`);
      }
    }
    throw new InstanceLockError(`Runtime lock already held: ${this.lockPath}`);
  }
  release() {
    if (this.fd === null) {
      return;
    }
    const fd = this.fd;
    const expectedToken = this.token;
    this.fd = null;
    this.token = null;
    try {
      fs15.closeSync(fd);
    } finally {
      if (expectedToken === null || this.readLockPayload()?.token === expectedToken) {
        this.safeUnlink();
      }
    }
  }
  readLockPayload() {
    try {
      const raw = fs15.readFileSync(this.lockPath, "utf8");
      const parsed = JSON.parse(raw);
      if (typeof parsed.pid === "number" && typeof parsed.token === "string") {
        return {
          pid: parsed.pid,
          token: parsed.token,
          acquiredAt: typeof parsed.acquiredAt === "string" ? parsed.acquiredAt : ""
        };
      }
      return null;
    } catch {
      return null;
    }
  }
  tryReclaimStaleLock() {
    const existing = this.readLockPayload();
    if (!existing) {
      return false;
    }
    if (isProcessAlive(existing.pid)) {
      return false;
    }
    this.safeUnlink();
    return true;
  }
  safeUnlink() {
    try {
      fs15.unlinkSync(this.lockPath);
    } catch {
    }
  }
};

// ts/src/storage/mappers.ts
function utcNowIso() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
function asStr(val) {
  return String(val ?? "");
}
function asNullableStr(val) {
  return val === null || val === void 0 ? null : String(val);
}
function asNum(val) {
  return Number(val ?? 0);
}
function asNullableNum(val) {
  return val === null || val === void 0 ? null : Number(val);
}
function loadStrArray(raw) {
  const parsed = JSON.parse(asStr(raw) || "[]");
  if (!Array.isArray(parsed)) {
    return [];
  }
  return parsed.map((item) => String(item));
}
function loadRecord(raw) {
  const parsed = JSON.parse(asStr(raw) || "{}");
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return {};
  }
  return parsed;
}
function loadStrRecord(raw) {
  const rec = loadRecord(raw);
  const out = {};
  for (const [k, v] of Object.entries(rec)) {
    out[k] = String(v);
  }
  return out;
}
function rowToRun(row) {
  return {
    runId: asStr(row.run_id),
    goal: asStr(row.goal),
    repoRoot: asStr(row.repo_root),
    sourceBranch: asStr(row.source_branch),
    sourceHeadSha: asStr(row.source_head_sha),
    integrationBranch: asStr(row.integration_branch),
    status: asStr(row.status),
    contractEpoch: asNum(row.contract_epoch),
    profileSnapshot: asStr(row.profile_snapshot),
    totalCostUsd: asNum(row.total_cost_usd),
    totalTokens: asNum(row.total_tokens),
    createdAt: asStr(row.created_at),
    updatedAt: asStr(row.updated_at)
  };
}
function rowToRevision(row) {
  return {
    revId: asNum(row.rev_id),
    runId: asStr(row.run_id),
    gitSha: asStr(row.git_sha),
    parentSha: asNullableStr(row.parent_sha),
    contractEpoch: asNum(row.contract_epoch),
    sourceTicketId: asNullableStr(row.source_ticket_id),
    sourceAgentId: asNullableStr(row.source_agent_id),
    moduleId: asNullableStr(row.module_id),
    summary: asStr(row.summary),
    rationale: asStr(row.rationale),
    fixedBugIds: loadStrArray(row.fixed_bug_ids_json),
    filesChanged: loadStrArray(row.files_changed_json),
    diffStat: asStr(row.diff_stat),
    createdAt: asStr(row.created_at)
  };
}
function rowToModule(row) {
  return {
    moduleId: asStr(row.module_id),
    runId: asStr(row.run_id),
    name: asStr(row.name),
    writeScope: loadStrArray(row.write_scope_json),
    contractPaths: loadStrArray(row.contract_paths_json),
    dependsOn: loadStrArray(row.depends_on_json)
  };
}
function rowToAgent(row) {
  return {
    agentId: asStr(row.agent_id),
    runId: asStr(row.run_id),
    role: asStr(row.role),
    moduleId: asNullableStr(row.module_id),
    slotId: asStr(row.slot_id),
    state: asStr(row.state),
    worktreePath: asNullableStr(row.worktree_path),
    branchName: asNullableStr(row.branch_name),
    currentRevId: asNum(row.current_rev_id),
    lastGreenSha: asNullableStr(row.last_green_sha),
    nativeSessionId: asNullableStr(row.native_session_id),
    activeRunToken: asNullableStr(row.active_run_token),
    writeScope: loadStrArray(row.write_scope_json),
    readContracts: loadStrArray(row.read_contracts_json),
    version: asNum(row.version),
    updatedAt: asStr(row.updated_at)
  };
}
function rowToTicket(row) {
  return {
    ticketId: asStr(row.ticket_id),
    runId: asStr(row.run_id),
    kind: asStr(row.kind),
    title: asStr(row.title),
    objective: asStr(row.objective),
    moduleId: asNullableStr(row.module_id),
    creatorAgentId: asStr(row.creator_agent_id),
    assigneeAgentId: asStr(row.assignee_agent_id),
    state: asStr(row.state),
    basedOnRevId: asNum(row.based_on_rev_id),
    basedOnSha: asStr(row.based_on_sha),
    contractEpoch: asNum(row.contract_epoch),
    reproCommand: asNullableStr(row.repro_command),
    consecutiveFails: asNum(row.consecutive_fails),
    lastFailureLog: asStr(row.last_failure_log),
    humanGuidance: asStr(row.human_guidance),
    candidateSha: asNullableStr(row.candidate_sha),
    version: asNum(row.version),
    createdAt: asStr(row.created_at),
    updatedAt: asStr(row.updated_at)
  };
}
function rowToMergeEntry(row) {
  return {
    queueId: asNum(row.queue_id),
    runId: asStr(row.run_id),
    ticketId: asStr(row.ticket_id),
    agentId: asStr(row.agent_id),
    branchName: asStr(row.branch_name),
    candidateSha: asStr(row.candidate_sha),
    basedOnRevId: asNum(row.based_on_rev_id),
    contractEpoch: asNum(row.contract_epoch),
    status: asStr(row.status),
    priority: asNum(row.priority),
    attemptCount: asNum(row.attempt_count),
    mergedRevId: asNullableNum(row.merged_rev_id),
    lastError: asNullableStr(row.last_error),
    enqueuedAt: asStr(row.enqueued_at),
    finishedAt: asNullableStr(row.finished_at)
  };
}
function rowToThread(row) {
  return {
    threadId: asStr(row.thread_id),
    runId: asStr(row.run_id),
    kind: asStr(row.kind),
    topic: asStr(row.topic),
    relatedTicketId: asNullableStr(row.related_ticket_id),
    state: asStr(row.state),
    debateRound: asNum(row.debate_round),
    maxRounds: asNum(row.max_rounds),
    requiredVoters: loadStrArray(row.required_voters_json),
    votes: loadStrRecord(row.votes_json),
    createdAt: asStr(row.created_at),
    updatedAt: asStr(row.updated_at)
  };
}
function rowToMessage(row) {
  const stanceRaw = asNullableStr(row.stance);
  return {
    msgId: asNum(row.msg_id),
    threadId: asStr(row.thread_id),
    runId: asStr(row.run_id),
    senderId: asStr(row.sender_id),
    recipientId: asNullableStr(row.recipient_id),
    kind: asStr(row.kind),
    stance: stanceRaw,
    content: asStr(row.content),
    basedOnRevId: asNum(row.based_on_rev_id),
    commitSha: asNullableStr(row.commit_sha),
    isRead: Boolean(row.is_read),
    createdAt: asStr(row.created_at)
  };
}
function rowToWaitEdge(row) {
  return {
    edgeId: asNum(row.edge_id),
    runId: asStr(row.run_id),
    waiterAgentId: asStr(row.waiter_agent_id),
    targetAgentId: asStr(row.target_agent_id),
    threadId: asStr(row.thread_id),
    state: asStr(row.state),
    createdAt: asStr(row.created_at),
    resolvedAt: asNullableStr(row.resolved_at)
  };
}
function rowToDecision(row) {
  return {
    decisionId: asStr(row.decision_id),
    runId: asStr(row.run_id),
    triggerReason: asStr(row.trigger_reason),
    targetType: asStr(row.target_type),
    targetId: asStr(row.target_id),
    status: asStr(row.status),
    title: asStr(row.title),
    summary: asStr(row.summary),
    evidence: loadRecord(row.evidence_json),
    options: loadStrArray(row.options_json),
    chosenOption: asNullableStr(row.chosen_option),
    humanGuidance: asNullableStr(row.human_guidance),
    createdAt: asStr(row.created_at),
    resolvedAt: asNullableStr(row.resolved_at)
  };
}
function rowToEvent(row) {
  return {
    seq: asNum(row.seq),
    runId: asStr(row.run_id),
    eventType: asStr(row.event_type),
    actor: asStr(row.actor),
    agentId: asNullableStr(row.agent_id),
    revId: asNullableNum(row.rev_id),
    payload: loadRecord(row.payload_json),
    createdAt: asStr(row.created_at)
  };
}

// ts/src/storage/core-repo.ts
var CoreRepository = class {
  db;
  constructor(db) {
    this.db = db;
  }
  appendEventInTx(conn, input) {
    const ts = input.createdAt ?? utcNowIso();
    const safePayload = redactText(JSON.stringify(input.payload ?? {}));
    const result = conn.prepare(
      `INSERT INTO event_log (
          run_id, event_type, actor, agent_id, rev_id, payload_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      input.runId,
      input.eventType,
      input.actor,
      input.agentId ?? null,
      input.revId ?? null,
      safePayload,
      ts
    );
    return Number(result.lastInsertRowid);
  }
  createRun(input) {
    const now = utcNowIso();
    const integrationBranch = input.integrationBranch ?? "team/integration";
    const status = input.status ?? "bootstrapping";
    const actor = input.actor ?? "system";
    const safeSnapshot = redactText(input.profileSnapshot);
    try {
      this.db.immediateTransaction((conn) => {
        conn.prepare(
          `INSERT INTO runs (
              run_id, goal, repo_root, source_branch, source_head_sha,
              integration_branch, status, contract_epoch, profile_snapshot,
              total_cost_usd, total_tokens, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, 0.0, 0, ?, ?)`
        ).run(
          input.runId,
          input.goal,
          input.repoRoot,
          input.sourceBranch,
          input.sourceHeadSha,
          integrationBranch,
          status,
          safeSnapshot,
          now,
          now
        );
        this.appendEventInTx(conn, {
          runId: input.runId,
          eventType: "RunCreated",
          actor,
          payload: { goal: input.goal, source_branch: input.sourceBranch, status },
          createdAt: now
        });
      });
    } catch (err) {
      const msg = String(err);
      if (msg.includes("idx_single_active_run") || msg.includes("UNIQUE constraint failed: runs.repo_root")) {
        throw new ActiveRunConflictError(`An active run already exists for repo: ${input.repoRoot}`);
      }
      throw new StorageError(msg);
    }
    return this.getRun(input.runId);
  }
  getRun(runId) {
    const row = this.db.requireConn().prepare("SELECT * FROM runs WHERE run_id = ?").get(runId);
    if (!row) {
      throw new RecordNotFoundError(`Run not found: ${runId}`);
    }
    return rowToRun(row);
  }
  findActiveRun(repoRoot) {
    const row = this.db.requireConn().prepare(
      `SELECT * FROM runs
         WHERE repo_root = ?
           AND status IN ('bootstrapping','awaiting_plan','running','paused','awaiting_delivery')
         ORDER BY created_at DESC LIMIT 1`
    ).get(repoRoot);
    return row ? rowToRun(row) : null;
  }
  updateRunStatus(runId, status, actor = "system") {
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      const res = conn.prepare("UPDATE runs SET status = ?, updated_at = ? WHERE run_id = ?").run(status, now, runId);
      if (res.changes === 0) {
        throw new RecordNotFoundError(`Run not found: ${runId}`);
      }
      this.appendEventInTx(conn, {
        runId,
        eventType: "RunStatusChanged",
        actor,
        payload: { status },
        createdAt: now
      });
    });
    return this.getRun(runId);
  }
  incrementContractEpoch(runId, actor = "system", reason = "") {
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      const res = conn.prepare(
        "UPDATE runs SET contract_epoch = contract_epoch + 1, updated_at = ? WHERE run_id = ?"
      ).run(now, runId);
      if (res.changes === 0) {
        throw new RecordNotFoundError(`Run not found: ${runId}`);
      }
      const row = conn.prepare("SELECT contract_epoch FROM runs WHERE run_id = ?").get(runId);
      const newEpoch = Number(row?.contract_epoch ?? 1);
      this.appendEventInTx(conn, {
        runId,
        eventType: "ContractEpochIncremented",
        actor,
        payload: { contract_epoch: newEpoch, reason },
        createdAt: now
      });
    });
    return this.getRun(runId);
  }
  appendRevision(input) {
    const now = utcNowIso();
    const revId = this.db.immediateTransaction((conn) => {
      const res = conn.prepare(
        `INSERT INTO revisions (
            run_id, git_sha, parent_sha, contract_epoch, source_ticket_id,
            source_agent_id, module_id, summary, rationale,
            fixed_bug_ids_json, files_changed_json, diff_stat, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        input.runId,
        input.gitSha,
        input.parentSha,
        input.contractEpoch,
        input.sourceTicketId ?? null,
        input.sourceAgentId ?? null,
        input.moduleId ?? null,
        input.summary,
        input.rationale ?? "",
        JSON.stringify([...input.fixedBugIds ?? []]),
        JSON.stringify([...input.filesChanged ?? []]),
        input.diffStat ?? "",
        now
      );
      const id = Number(res.lastInsertRowid);
      this.appendEventInTx(conn, {
        runId: input.runId,
        eventType: "RevisionRecorded",
        actor: input.actor ?? "system",
        agentId: input.sourceAgentId ?? null,
        revId: id,
        payload: { git_sha: input.gitSha, summary: input.summary, module_id: input.moduleId ?? null },
        createdAt: now
      });
      return id;
    });
    return this.getRevision(revId);
  }
  getRevision(revId) {
    const row = this.db.requireConn().prepare("SELECT * FROM revisions WHERE rev_id = ?").get(revId);
    if (!row) {
      throw new RecordNotFoundError(`Revision not found: ${revId}`);
    }
    return rowToRevision(row);
  }
  getLatestRevision(runId) {
    const row = this.db.requireConn().prepare("SELECT * FROM revisions WHERE run_id = ? ORDER BY rev_id DESC LIMIT 1").get(runId);
    return row ? rowToRevision(row) : null;
  }
  listRevisions(runId) {
    const rows = this.db.requireConn().prepare("SELECT * FROM revisions WHERE run_id = ? ORDER BY rev_id ASC").all(runId);
    return rows.map(rowToRevision);
  }
  upsertModule(input) {
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      conn.prepare(
        `INSERT INTO modules (
            module_id, run_id, name, write_scope_json, contract_paths_json, depends_on_json
          ) VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(run_id, module_id) DO UPDATE SET
            name = excluded.name,
            write_scope_json = excluded.write_scope_json,
            contract_paths_json = excluded.contract_paths_json,
            depends_on_json = excluded.depends_on_json`
      ).run(
        input.moduleId,
        input.runId,
        input.name,
        JSON.stringify([...input.writeScope]),
        JSON.stringify([...input.contractPaths]),
        JSON.stringify([...input.dependsOn ?? []])
      );
      this.appendEventInTx(conn, {
        runId: input.runId,
        eventType: "ModuleUpserted",
        actor: input.actor ?? "system",
        payload: { module_id: input.moduleId, name: input.name },
        createdAt: now
      });
    });
    const row = this.db.requireConn().prepare("SELECT * FROM modules WHERE run_id = ? AND module_id = ?").get(input.runId, input.moduleId);
    if (!row) {
      throw new RecordNotFoundError(`Module not found: ${input.moduleId}`);
    }
    return rowToModule(row);
  }
  listModules(runId) {
    const rows = this.db.requireConn().prepare("SELECT * FROM modules WHERE run_id = ? ORDER BY module_id ASC").all(runId);
    return rows.map(rowToModule);
  }
  listEvents(runId, afterSeq = 0) {
    const rows = this.db.requireConn().prepare("SELECT * FROM event_log WHERE run_id = ? AND seq > ? ORDER BY seq ASC").all(runId, afterSeq);
    return rows.map(rowToEvent);
  }
};

// ts/src/storage/agent-ticket-repo.ts
var AgentTicketRepository = class extends CoreRepository {
  createAgent(input) {
    const now = utcNowIso();
    const state = input.state ?? "Idle";
    const currentRevId = input.currentRevId ?? 0;
    this.db.immediateTransaction((conn) => {
      conn.prepare(
        `INSERT INTO agents (
            agent_id, run_id, role, module_id, slot_id, state,
            worktree_path, branch_name, current_rev_id, last_green_sha,
            write_scope_json, read_contracts_json, version, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
      ).run(
        input.agentId,
        input.runId,
        input.role,
        input.moduleId ?? null,
        input.slotId,
        state,
        input.worktreePath ?? null,
        input.branchName ?? null,
        currentRevId,
        input.lastGreenSha ?? null,
        JSON.stringify([...input.writeScope ?? []]),
        JSON.stringify([...input.readContracts ?? []]),
        now
      );
      this.appendEventInTx(conn, {
        runId: input.runId,
        eventType: "AgentCreated",
        actor: input.actor ?? "system",
        agentId: input.agentId,
        revId: currentRevId,
        payload: { role: input.role, module_id: input.moduleId ?? null, slot_id: input.slotId },
        createdAt: now
      });
    });
    return this.getAgent(input.agentId);
  }
  getAgent(agentId) {
    const row = this.db.requireConn().prepare("SELECT * FROM agents WHERE agent_id = ?").get(agentId);
    if (!row) {
      throw new RecordNotFoundError(`Agent not found: ${agentId}`);
    }
    return rowToAgent(row);
  }
  listAgents(runId) {
    const rows = this.db.requireConn().prepare("SELECT * FROM agents WHERE run_id = ? ORDER BY agent_id ASC").all(runId);
    return rows.map(rowToAgent);
  }
  listAgentsWithActiveTurn(runId) {
    const rows = this.db.requireConn().prepare(
      `SELECT * FROM agents
         WHERE run_id = ? AND active_run_token IS NOT NULL
         ORDER BY agent_id ASC`
    ).all(runId);
    return rows.map(rowToAgent);
  }
  updateAgentWorkspace(agentId, input) {
    const now = utcNowIso();
    const agent = this.getAgent(agentId);
    this.db.immediateTransaction((conn) => {
      const res = input.expectedVersion !== void 0 ? conn.prepare(
        `UPDATE agents
                 SET worktree_path = ?, branch_name = ?, current_rev_id = ?,
                     last_green_sha = ?, version = version + 1, updated_at = ?
                 WHERE agent_id = ? AND version = ?`
      ).run(
        input.worktreePath,
        input.branchName,
        input.currentRevId,
        input.lastGreenSha,
        now,
        agentId,
        input.expectedVersion
      ) : conn.prepare(
        `UPDATE agents
                 SET worktree_path = ?, branch_name = ?, current_rev_id = ?,
                     last_green_sha = ?, version = version + 1, updated_at = ?
                 WHERE agent_id = ?`
      ).run(
        input.worktreePath,
        input.branchName,
        input.currentRevId,
        input.lastGreenSha,
        now,
        agentId
      );
      if (res.changes === 0) {
        throw new OptimisticLockError(`Agent version conflict: ${agentId}`);
      }
      this.appendEventInTx(conn, {
        runId: agent.runId,
        eventType: "AgentWorkspaceUpdated",
        actor: input.actor ?? "system",
        agentId,
        revId: input.currentRevId,
        payload: { branch_name: input.branchName, last_green_sha: input.lastGreenSha },
        createdAt: now
      });
    });
    return this.getAgent(agentId);
  }
  setAgentTurnState(agentId, input) {
    const now = utcNowIso();
    const agent = this.getAgent(agentId);
    this.db.immediateTransaction((conn) => {
      const res = input.expectedVersion !== void 0 ? conn.prepare(
        `UPDATE agents
                 SET state = ?, active_run_token = ?, version = version + 1, updated_at = ?
                 WHERE agent_id = ? AND version = ?`
      ).run(input.state, input.activeRunToken, now, agentId, input.expectedVersion) : conn.prepare(
        `UPDATE agents
                 SET state = ?, active_run_token = ?, version = version + 1, updated_at = ?
                 WHERE agent_id = ?`
      ).run(input.state, input.activeRunToken, now, agentId);
      if (res.changes === 0) {
        throw new OptimisticLockError(`Agent version conflict: ${agentId}`);
      }
      this.appendEventInTx(conn, {
        runId: agent.runId,
        eventType: "AgentStateChanged",
        actor: input.actor ?? "system",
        agentId,
        payload: { state: input.state, has_active_turn: input.activeRunToken !== null },
        createdAt: now
      });
    });
    return this.getAgent(agentId);
  }
  updateAgentNativeSessionId(agentId, nativeSessionId, actor = "scheduler") {
    const now = utcNowIso();
    const agent = this.getAgent(agentId);
    this.db.immediateTransaction((conn) => {
      conn.prepare(
        `UPDATE agents
           SET native_session_id = ?, version = version + 1, updated_at = ?
           WHERE agent_id = ?`
      ).run(nativeSessionId, now, agentId);
      this.appendEventInTx(conn, {
        runId: agent.runId,
        eventType: "AgentSessionBound",
        actor,
        agentId,
        payload: { native_session_id: nativeSessionId },
        createdAt: now
      });
    });
    return this.getAgent(agentId);
  }
  createTicket(input) {
    const now = utcNowIso();
    const state = input.state ?? "Open";
    this.db.immediateTransaction((conn) => {
      conn.prepare(
        `INSERT INTO tickets (
            ticket_id, run_id, kind, title, objective, module_id,
            creator_agent_id, assignee_agent_id, state,
            based_on_rev_id, based_on_sha, contract_epoch, repro_command,
            consecutive_fails, last_failure_log, human_guidance,
            candidate_sha, version, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '', '', NULL, 0, ?, ?)`
      ).run(
        input.ticketId,
        input.runId,
        input.kind,
        input.title,
        input.objective,
        input.moduleId ?? null,
        input.creatorAgentId,
        input.assigneeAgentId,
        state,
        input.basedOnRevId,
        input.basedOnSha,
        input.contractEpoch,
        input.reproCommand ?? null,
        now,
        now
      );
      this.appendEventInTx(conn, {
        runId: input.runId,
        eventType: "TicketCreated",
        actor: input.actor ?? "system",
        agentId: input.assigneeAgentId,
        revId: input.basedOnRevId,
        payload: { ticket_id: input.ticketId, kind: input.kind, state },
        createdAt: now
      });
    });
    return this.getTicket(input.ticketId);
  }
  getTicket(ticketId) {
    const row = this.db.requireConn().prepare("SELECT * FROM tickets WHERE ticket_id = ?").get(ticketId);
    if (!row) {
      throw new RecordNotFoundError(`Ticket not found: ${ticketId}`);
    }
    return rowToTicket(row);
  }
  listTickets(runId, assigneeAgentId) {
    const conn = this.db.requireConn();
    const rows = assigneeAgentId !== void 0 ? conn.prepare(
      `SELECT * FROM tickets
               WHERE run_id = ? AND assignee_agent_id = ?
               ORDER BY created_at ASC`
    ).all(runId, assigneeAgentId) : conn.prepare("SELECT * FROM tickets WHERE run_id = ? ORDER BY created_at ASC").all(runId);
    return rows.map(rowToTicket);
  }
  updateTicketState(ticketId, input) {
    const now = utcNowIso();
    const ticket = this.getTicket(ticketId);
    const newFails = input.resetFails ? 0 : ticket.consecutiveFails + (input.incrementFails ? 1 : 0);
    const safeLog = input.failureLog !== void 0 && input.failureLog !== null ? redactText(input.failureLog) : ticket.lastFailureLog;
    const newSha = input.candidateSha !== void 0 ? input.candidateSha : ticket.candidateSha;
    this.db.immediateTransaction((conn) => {
      const res = input.expectedVersion !== void 0 ? conn.prepare(
        `UPDATE tickets
                 SET state = ?, candidate_sha = ?, consecutive_fails = ?,
                     last_failure_log = ?, version = version + 1, updated_at = ?
                 WHERE ticket_id = ? AND version = ?`
      ).run(input.state, newSha, newFails, safeLog, now, ticketId, input.expectedVersion) : conn.prepare(
        `UPDATE tickets
                 SET state = ?, candidate_sha = ?, consecutive_fails = ?,
                     last_failure_log = ?, version = version + 1, updated_at = ?
                 WHERE ticket_id = ?`
      ).run(input.state, newSha, newFails, safeLog, now, ticketId);
      if (res.changes === 0) {
        throw new OptimisticLockError(`Ticket version conflict: ${ticketId}`);
      }
      this.appendEventInTx(conn, {
        runId: ticket.runId,
        eventType: "TicketStateChanged",
        actor: input.actor ?? "system",
        agentId: ticket.assigneeAgentId,
        payload: { ticket_id: ticketId, state: input.state, consecutive_fails: newFails },
        createdAt: now
      });
    });
    return this.getTicket(ticketId);
  }
};

// ts/src/storage/merge-recovery-repo.ts
var MergeRecoveryRepository = class extends AgentTicketRepository {
  enqueueMerge(input) {
    const now = utcNowIso();
    const priority = input.priority ?? 0;
    const queueId = this.db.immediateTransaction((conn) => {
      const res = conn.prepare(
        `INSERT INTO merge_queue (
            run_id, ticket_id, agent_id, branch_name, candidate_sha,
            based_on_rev_id, contract_epoch, status, priority,
            attempt_count, enqueued_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'queued', ?, 0, ?)`
      ).run(
        input.runId,
        input.ticketId,
        input.agentId,
        input.branchName,
        input.candidateSha,
        input.basedOnRevId,
        input.contractEpoch,
        priority,
        now
      );
      const id = Number(res.lastInsertRowid);
      this.appendEventInTx(conn, {
        runId: input.runId,
        eventType: "MergeEnqueued",
        actor: input.actor ?? "system",
        agentId: input.agentId,
        revId: input.basedOnRevId,
        payload: { queue_id: id, ticket_id: input.ticketId, candidate_sha: input.candidateSha },
        createdAt: now
      });
      return id;
    });
    return this.getMergeEntry(queueId);
  }
  getMergeEntry(queueId) {
    const row = this.db.requireConn().prepare("SELECT * FROM merge_queue WHERE queue_id = ?").get(queueId);
    if (!row) {
      throw new RecordNotFoundError(`Merge queue entry not found: ${queueId}`);
    }
    return rowToMergeEntry(row);
  }
  listInFlightMerges(runId) {
    const rows = this.db.requireConn().prepare(
      `SELECT * FROM merge_queue
         WHERE run_id = ? AND status IN ('verifying', 'merging')
         ORDER BY queue_id ASC`
    ).all(runId);
    return rows.map(rowToMergeEntry);
  }
  /** Atomically claim the head queued merge item (`queued -> verifying`). */
  claimNextMerge(runId, actor = "merge_gate") {
    const now = utcNowIso();
    const claimedId = this.db.immediateTransaction((conn) => {
      const activeRow = conn.prepare(
        `SELECT queue_id FROM merge_queue
           WHERE run_id = ? AND status IN ('verifying', 'merging')
           LIMIT 1`
      ).get(runId);
      if (activeRow) {
        return null;
      }
      const nextRow = conn.prepare(
        `SELECT * FROM merge_queue
           WHERE run_id = ? AND status = 'queued'
           ORDER BY priority DESC, queue_id ASC
           LIMIT 1`
      ).get(runId);
      if (!nextRow) {
        return null;
      }
      const id = Number(nextRow.queue_id);
      conn.prepare(
        `UPDATE merge_queue
           SET status = 'verifying', attempt_count = attempt_count + 1
           WHERE queue_id = ?`
      ).run(id);
      this.appendEventInTx(conn, {
        runId,
        eventType: "MergeClaimed",
        actor,
        agentId: String(nextRow.agent_id),
        payload: { queue_id: id, ticket_id: String(nextRow.ticket_id) },
        createdAt: now
      });
      return id;
    });
    return claimedId === null ? null : this.getMergeEntry(claimedId);
  }
  markMergeMerging(queueId, actor = "merge_gate") {
    const entry = this.getMergeEntry(queueId);
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      conn.prepare("UPDATE merge_queue SET status = 'merging' WHERE queue_id = ?").run(queueId);
      this.appendEventInTx(conn, {
        runId: entry.runId,
        eventType: "MergeCommitting",
        actor,
        agentId: entry.agentId,
        payload: { queue_id: queueId, ticket_id: entry.ticketId },
        createdAt: now
      });
    });
  }
  /** Atomically record revision, mark ticket Merged, mark queue merged, and log event. */
  completeMergeSuccess(input) {
    const entry = this.getMergeEntry(input.queueId);
    const now = utcNowIso();
    const revId = this.db.immediateTransaction((conn) => {
      const revRes = conn.prepare(
        `INSERT INTO revisions (
            run_id, git_sha, parent_sha, contract_epoch, source_ticket_id,
            source_agent_id, module_id, summary, rationale,
            fixed_bug_ids_json, files_changed_json, diff_stat, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        entry.runId,
        input.mergedSha,
        input.parentSha,
        entry.contractEpoch,
        entry.ticketId,
        entry.agentId,
        input.moduleId ?? null,
        input.summary,
        input.rationale ?? "",
        JSON.stringify([...input.fixedBugIds ?? []]),
        JSON.stringify([...input.filesChanged ?? []]),
        input.diffStat ?? "",
        now
      );
      const id = Number(revRes.lastInsertRowid);
      conn.prepare(
        `UPDATE merge_queue
           SET status = 'merged', merged_rev_id = ?, finished_at = ?, last_error = NULL
           WHERE queue_id = ?`
      ).run(id, now, input.queueId);
      conn.prepare(
        `UPDATE tickets
           SET state = 'Merged', consecutive_fails = 0, version = version + 1, updated_at = ?
           WHERE ticket_id = ?`
      ).run(now, entry.ticketId);
      this.appendEventInTx(conn, {
        runId: entry.runId,
        eventType: "RevisionMerged",
        actor: input.actor ?? "merge_gate",
        agentId: entry.agentId,
        revId: id,
        payload: {
          queue_id: input.queueId,
          ticket_id: entry.ticketId,
          merged_sha: input.mergedSha,
          files_changed: [...input.filesChanged ?? []]
        },
        createdAt: now
      });
      return id;
    });
    return this.getRevision(revId);
  }
  markMergeRejected(queueId, error, actor = "merge_gate") {
    const entry = this.getMergeEntry(queueId);
    const now = utcNowIso();
    const safeErr = redactText(error);
    this.db.immediateTransaction((conn) => {
      conn.prepare(
        `UPDATE merge_queue
           SET status = 'rejected', last_error = ?, finished_at = ?
           WHERE queue_id = ?`
      ).run(safeErr, now, queueId);
      conn.prepare(
        `UPDATE tickets
           SET state = 'In_Progress', consecutive_fails = consecutive_fails + 1,
               last_failure_log = ?, version = version + 1, updated_at = ?
           WHERE ticket_id = ?`
      ).run(safeErr, now, entry.ticketId);
      this.appendEventInTx(conn, {
        runId: entry.runId,
        eventType: "MergeRejected",
        actor,
        agentId: entry.agentId,
        payload: { queue_id: queueId, ticket_id: entry.ticketId, error: safeErr },
        createdAt: now
      });
    });
  }
  markMergeStale(queueId, reason, actor = "merge_gate") {
    const entry = this.getMergeEntry(queueId);
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      conn.prepare(
        `UPDATE merge_queue
           SET status = 'stale', last_error = ?, finished_at = ?
           WHERE queue_id = ?`
      ).run(reason, now, queueId);
      conn.prepare(
        `UPDATE tickets
           SET state = 'In_Progress', version = version + 1, updated_at = ?
           WHERE ticket_id = ?`
      ).run(now, entry.ticketId);
      this.appendEventInTx(conn, {
        runId: entry.runId,
        eventType: "MergeMarkedStale",
        actor,
        agentId: entry.agentId,
        payload: { queue_id: queueId, ticket_id: entry.ticketId, reason },
        createdAt: now
      });
    });
  }
  requeueMerge(queueId, reason, actor = "merge_gate") {
    const entry = this.getMergeEntry(queueId);
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      conn.prepare(
        `UPDATE merge_queue
           SET status = 'queued', last_error = ?, finished_at = NULL
           WHERE queue_id = ?`
      ).run(reason, queueId);
      this.appendEventInTx(conn, {
        runId: entry.runId,
        eventType: "MergeRequeued",
        actor,
        agentId: entry.agentId,
        payload: { queue_id: queueId, ticket_id: entry.ticketId, reason },
        createdAt: now
      });
    });
  }
  reconcileAgentAfterCrash(agentId, snapshotPath, resetSha, actor = "recovery") {
    const agent = this.getAgent(agentId);
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      conn.prepare(
        `UPDATE agents
           SET state = 'Idle', active_run_token = NULL, version = version + 1, updated_at = ?
           WHERE agent_id = ?`
      ).run(now, agentId);
      this.appendEventInTx(conn, {
        runId: agent.runId,
        eventType: "AgentRecovered",
        actor,
        agentId,
        payload: { snapshot_path: snapshotPath, reset_sha: resetSha },
        createdAt: now
      });
    });
    return this.getAgent(agentId);
  }
  recordRecoveryCompleted(runId, summary, actor = "recovery") {
    const now = utcNowIso();
    return this.db.immediateTransaction(
      (conn) => this.appendEventInTx(conn, {
        runId,
        eventType: "RecoveryCompleted",
        actor,
        payload: summary,
        createdAt: now
      })
    );
  }
};

// ts/src/storage/bus-decision-repo.ts
var StateRepository = class extends MergeRecoveryRepository {
  createThread(input) {
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      conn.prepare(
        `INSERT INTO threads (
            thread_id, run_id, kind, topic, related_ticket_id, state,
            debate_round, max_rounds, required_voters_json, votes_json,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, 'Open', 0, ?, ?, '{}', ?, ?)`
      ).run(
        input.threadId,
        input.runId,
        input.kind,
        redactText(input.topic),
        input.relatedTicketId ?? null,
        input.maxRounds,
        JSON.stringify([...input.requiredVoters ?? []]),
        now,
        now
      );
      this.appendEventInTx(conn, {
        runId: input.runId,
        eventType: "ThreadCreated",
        actor: input.actor ?? "bus",
        payload: { thread_id: input.threadId, kind: input.kind, topic: input.topic },
        createdAt: now
      });
    });
    return this.getThread(input.threadId);
  }
  getThread(threadId) {
    const row = this.db.requireConn().prepare("SELECT * FROM threads WHERE thread_id = ?").get(threadId);
    if (!row) {
      throw new RecordNotFoundError(`Thread not found: ${threadId}`);
    }
    return rowToThread(row);
  }
  listThreads(runId) {
    const rows = this.db.requireConn().prepare("SELECT * FROM threads WHERE run_id = ? ORDER BY created_at ASC").all(runId);
    return rows.map(rowToThread);
  }
  updateThread(threadId, patch) {
    const thread = this.getThread(threadId);
    const newState = patch.state ?? thread.state;
    const newRound = patch.debateRound ?? thread.debateRound;
    const newVotes = patch.votes ?? thread.votes;
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      conn.prepare(
        `UPDATE threads
           SET state = ?, debate_round = ?, votes_json = ?, updated_at = ?
           WHERE thread_id = ?`
      ).run(newState, newRound, JSON.stringify(newVotes), now, threadId);
      this.appendEventInTx(conn, {
        runId: thread.runId,
        eventType: "ThreadUpdated",
        actor: patch.actor ?? "bus",
        payload: { thread_id: threadId, state: newState, debate_round: newRound },
        createdAt: now
      });
    });
    return this.getThread(threadId);
  }
  appendMessage(input) {
    const now = utcNowIso();
    const safeContent = redactText(input.content);
    const msgId = this.db.immediateTransaction((conn) => {
      const res = conn.prepare(
        `INSERT INTO messages (
            thread_id, run_id, sender_id, recipient_id, kind, stance,
            content, based_on_rev_id, commit_sha, is_read, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
      ).run(
        input.threadId,
        input.runId,
        input.senderId,
        input.recipientId ?? null,
        input.kind,
        input.stance ?? null,
        safeContent,
        input.basedOnRevId,
        input.commitSha ?? null,
        now
      );
      const id = Number(res.lastInsertRowid);
      this.appendEventInTx(conn, {
        runId: input.runId,
        eventType: "MessagePosted",
        actor: input.senderId,
        agentId: input.recipientId ?? null,
        revId: input.basedOnRevId,
        payload: {
          msg_id: id,
          thread_id: input.threadId,
          kind: input.kind,
          stance: input.stance ?? null,
          recipient_id: input.recipientId ?? null
        },
        createdAt: now
      });
      return id;
    });
    const row = this.db.requireConn().prepare("SELECT * FROM messages WHERE msg_id = ?").get(msgId);
    if (!row) {
      throw new StorageError(`Inserted message missing: ${msgId}`);
    }
    return rowToMessage(row);
  }
  listThreadMessages(threadId) {
    const rows = this.db.requireConn().prepare("SELECT * FROM messages WHERE thread_id = ? ORDER BY msg_id ASC").all(threadId);
    return rows.map(rowToMessage);
  }
  listUnreadMessages(runId, agentId) {
    const rows = this.db.requireConn().prepare(
      `SELECT * FROM messages
         WHERE run_id = ? AND is_read = 0
           AND (recipient_id = ? OR (recipient_id IS NULL AND sender_id != ?))
         ORDER BY msg_id ASC`
    ).all(runId, agentId, agentId);
    return rows.map(rowToMessage);
  }
  markMessagesRead(runId, msgIds, actor = "scheduler") {
    if (msgIds.length === 0) {
      return;
    }
    const now = utcNowIso();
    const placeholders = msgIds.map(() => "?").join(",");
    this.db.immediateTransaction((conn) => {
      conn.prepare(`UPDATE messages SET is_read = 1 WHERE run_id = ? AND msg_id IN (${placeholders})`).run(runId, ...msgIds);
      this.appendEventInTx(conn, {
        runId,
        eventType: "MessagesMarkedRead",
        actor,
        payload: { msg_ids: [...msgIds] },
        createdAt: now
      });
    });
  }
  insertWaitEdge(input) {
    const now = utcNowIso();
    let edgeId;
    try {
      edgeId = this.db.immediateTransaction((conn) => {
        const res = conn.prepare(
          `INSERT INTO wait_edges (
              run_id, waiter_agent_id, target_agent_id, thread_id, state, created_at
            ) VALUES (?, ?, ?, ?, 'active', ?)`
        ).run(input.runId, input.waiterAgentId, input.targetAgentId, input.threadId, now);
        const id = Number(res.lastInsertRowid);
        this.appendEventInTx(conn, {
          runId: input.runId,
          eventType: "WaitEdgeCreated",
          actor: input.actor ?? "bus",
          agentId: input.waiterAgentId,
          payload: {
            edge_id: id,
            waiter: input.waiterAgentId,
            target: input.targetAgentId,
            thread_id: input.threadId
          },
          createdAt: now
        });
        return id;
      });
    } catch (err) {
      throw new StorageError(`Invalid or duplicate active wait edge: ${String(err)}`);
    }
    const row = this.db.requireConn().prepare("SELECT * FROM wait_edges WHERE edge_id = ?").get(edgeId);
    if (!row) {
      throw new StorageError(`Inserted wait edge missing: ${edgeId}`);
    }
    return rowToWaitEdge(row);
  }
  listActiveWaitEdges(runId) {
    const rows = this.db.requireConn().prepare("SELECT * FROM wait_edges WHERE run_id = ? AND state = 'active' ORDER BY edge_id ASC").all(runId);
    return rows.map(rowToWaitEdge);
  }
  listAgentActiveWaits(runId, waiterAgentId) {
    const rows = this.db.requireConn().prepare(
      `SELECT * FROM wait_edges
         WHERE run_id = ? AND waiter_agent_id = ? AND state = 'active'
         ORDER BY edge_id ASC`
    ).all(runId, waiterAgentId);
    return rows.map(rowToWaitEdge);
  }
  resolveWaitEdgesForThread(runId, threadId, responderAgentId, actor = "bus") {
    const now = utcNowIso();
    const resolvedIds = this.db.immediateTransaction((conn) => {
      const rows = conn.prepare(
        `SELECT edge_id FROM wait_edges
           WHERE run_id = ? AND thread_id = ? AND target_agent_id = ? AND state = 'active'`
      ).all(runId, threadId, responderAgentId);
      if (rows.length === 0) {
        return [];
      }
      const ids = rows.map((r) => Number(r.edge_id));
      const placeholders2 = ids.map(() => "?").join(",");
      conn.prepare(
        `UPDATE wait_edges SET state = 'resolved', resolved_at = ?
           WHERE edge_id IN (${placeholders2})`
      ).run(now, ...ids);
      this.appendEventInTx(conn, {
        runId,
        eventType: "WaitEdgesResolved",
        actor,
        agentId: responderAgentId,
        payload: { thread_id: threadId, edge_ids: ids },
        createdAt: now
      });
      return ids;
    });
    if (resolvedIds.length === 0) {
      return [];
    }
    const placeholders = resolvedIds.map(() => "?").join(",");
    const updated = this.db.requireConn().prepare(`SELECT * FROM wait_edges WHERE edge_id IN (${placeholders}) ORDER BY edge_id ASC`).all(...resolvedIds);
    return updated.map(rowToWaitEdge);
  }
  markWaitEdgesState(runId, edgeIds, state, actor = "bus") {
    if (edgeIds.length === 0) {
      return;
    }
    const now = utcNowIso();
    const placeholders = edgeIds.map(() => "?").join(",");
    this.db.immediateTransaction((conn) => {
      conn.prepare(
        `UPDATE wait_edges SET state = ?, resolved_at = ?
           WHERE run_id = ? AND edge_id IN (${placeholders})`
      ).run(state, now, runId, ...edgeIds);
      this.appendEventInTx(conn, {
        runId,
        eventType: "WaitEdgesStateChanged",
        actor,
        payload: { edge_ids: [...edgeIds], state },
        createdAt: now
      });
    });
  }
  createHumanDecision(input) {
    const now = utcNowIso();
    const safeEvidence = redactText(JSON.stringify(input.evidence ?? {}));
    this.db.immediateTransaction((conn) => {
      conn.prepare(
        `INSERT INTO human_decisions (
            decision_id, run_id, trigger_reason, target_type, target_id,
            status, title, summary, evidence_json, options_json, created_at
          ) VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, ?)`
      ).run(
        input.decisionId,
        input.runId,
        input.triggerReason,
        input.targetType,
        input.targetId,
        redactText(input.title),
        redactText(input.summary),
        safeEvidence,
        JSON.stringify([...input.options]),
        now
      );
      this.appendEventInTx(conn, {
        runId: input.runId,
        eventType: "HumanDecisionOpened",
        actor: input.actor ?? "bus",
        payload: {
          decision_id: input.decisionId,
          trigger_reason: input.triggerReason,
          target_type: input.targetType,
          target_id: input.targetId
        },
        createdAt: now
      });
    });
    return this.getHumanDecision(input.decisionId);
  }
  getHumanDecision(decisionId) {
    const row = this.db.requireConn().prepare("SELECT * FROM human_decisions WHERE decision_id = ?").get(decisionId);
    if (!row) {
      throw new RecordNotFoundError(`Human decision not found: ${decisionId}`);
    }
    return rowToDecision(row);
  }
  listOpenDecisions(runId) {
    const rows = this.db.requireConn().prepare(
      `SELECT * FROM human_decisions
         WHERE run_id = ? AND status = 'open'
         ORDER BY created_at ASC`
    ).all(runId);
    return rows.map(rowToDecision);
  }
  resolveHumanDecision(decisionId, chosenOption, humanGuidance = null, actor = "human") {
    const decision = this.getHumanDecision(decisionId);
    const now = utcNowIso();
    const safeGuidance = humanGuidance !== null ? redactText(humanGuidance) : null;
    this.db.immediateTransaction((conn) => {
      conn.prepare(
        `UPDATE human_decisions
           SET status = 'resolved', chosen_option = ?, human_guidance = ?, resolved_at = ?
           WHERE decision_id = ?`
      ).run(chosenOption, safeGuidance, now, decisionId);
      this.appendEventInTx(conn, {
        runId: decision.runId,
        eventType: "HumanDecisionResolved",
        actor,
        payload: { decision_id: decisionId, chosen_option: chosenOption, target_id: decision.targetId },
        createdAt: now
      });
    });
    return this.getHumanDecision(decisionId);
  }
  updateTicketHumanGuidance(ticketId, humanGuidance, state, resetFails = false, actor = "human") {
    const ticket = this.getTicket(ticketId);
    const now = utcNowIso();
    const newFails = resetFails ? 0 : ticket.consecutiveFails;
    this.db.immediateTransaction((conn) => {
      conn.prepare(
        `UPDATE tickets
           SET state = ?, human_guidance = ?, consecutive_fails = ?,
               version = version + 1, updated_at = ?
           WHERE ticket_id = ?`
      ).run(state, redactText(humanGuidance), newFails, now, ticketId);
      this.appendEventInTx(conn, {
        runId: ticket.runId,
        eventType: "TicketHumanGuidanceInjected",
        actor,
        agentId: ticket.assigneeAgentId,
        payload: { ticket_id: ticketId, state, reset_fails: resetFails },
        createdAt: now
      });
    });
    return this.getTicket(ticketId);
  }
  addRunUsage(runId, tokens, costUsd, actor = "scheduler") {
    const now = utcNowIso();
    this.db.immediateTransaction((conn) => {
      const res = conn.prepare(
        `UPDATE runs
           SET total_tokens = total_tokens + ?, total_cost_usd = total_cost_usd + ?,
               updated_at = ?
           WHERE run_id = ?`
      ).run(tokens, costUsd, now, runId);
      if (res.changes === 0) {
        throw new RecordNotFoundError(`Run not found: ${runId}`);
      }
      this.appendEventInTx(conn, {
        runId,
        eventType: "RunUsageRecorded",
        actor,
        payload: { tokens, cost_usd: costUsd },
        createdAt: now
      });
    });
    return this.getRun(runId);
  }
  recordEvent(runId, eventType, actor, options) {
    return this.db.immediateTransaction(
      (conn) => this.appendEventInTx(conn, {
        runId,
        eventType,
        actor,
        agentId: options?.agentId ?? null,
        revId: options?.revId ?? null,
        payload: options?.payload
      })
    );
  }
};

// ts/src/runtime/verify-detector.ts
import fs16 from "node:fs";
import path19 from "node:path";
function detectProjectVerificationCommand(repoRoot) {
  const root = path19.resolve(repoRoot);
  const pkgPath = path19.join(root, "package.json");
  if (fs16.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs16.readFileSync(pkgPath, "utf8"));
      const scripts = pkg.scripts ?? {};
      const usePnpm = fs16.existsSync(path19.join(root, "pnpm-lock.yaml"));
      const pm = process.platform === "win32" ? usePnpm ? "pnpm.cmd" : "npm.cmd" : usePnpm ? "pnpm" : "npm";
      if (typeof scripts.test === "string" && scripts.test.trim() && !scripts.test.includes("no test specified")) {
        return { command: [pm, "test"], detectedFrom: "package.json#scripts.test" };
      }
      if (typeof scripts.typecheck === "string" && scripts.typecheck.trim()) {
        return { command: [pm, "run", "typecheck"], detectedFrom: "package.json#scripts.typecheck" };
      }
      if (typeof scripts.build === "string" && scripts.build.trim()) {
        return { command: [pm, "run", "build"], detectedFrom: "package.json#scripts.build" };
      }
    } catch {
    }
  }
  const hasPyproject = fs16.existsSync(path19.join(root, "pyproject.toml"));
  const hasPytestIni = fs16.existsSync(path19.join(root, "pytest.ini"));
  if (hasPyproject || hasPytestIni) {
    const winVenvPytest = path19.join(root, ".venv", "Scripts", "pytest.exe");
    const posixVenvPytest = path19.join(root, ".venv", "bin", "pytest");
    if (fs16.existsSync(winVenvPytest)) {
      return { command: [winVenvPytest, "-q"], detectedFrom: ".venv pytest" };
    }
    if (fs16.existsSync(posixVenvPytest)) {
      return { command: [posixVenvPytest, "-q"], detectedFrom: ".venv pytest" };
    }
    return { command: ["pytest", "-q"], detectedFrom: hasPyproject ? "pyproject.toml" : "pytest.ini" };
  }
  if (fs16.existsSync(path19.join(root, "go.mod"))) {
    return { command: ["go", "test", "./..."], detectedFrom: "go.mod" };
  }
  if (fs16.existsSync(path19.join(root, "Cargo.toml"))) {
    return { command: ["cargo", "test"], detectedFrom: "Cargo.toml" };
  }
  const testsDir = path19.join(root, "tests");
  if (fs16.existsSync(testsDir) && fs16.statSync(testsDir).isDirectory()) {
    const testFiles = fs16.readdirSync(testsDir).filter((f) => f.endsWith(".test.mjs") || f.endsWith(".test.js")).sort();
    if (testFiles.length > 0) {
      return {
        command: [process.execPath, path19.posix.join("tests", testFiles[0])],
        detectedFrom: `tests/${testFiles[0]}`
      };
    }
  }
  return null;
}

// ts/src/runtime/orchestrator.ts
var TeamOrchestrator = class {
  configStore;
  defaultVerificationCommand;
  sessions = /* @__PURE__ */ new Map();
  subscribers = /* @__PURE__ */ new Set();
  latestRunId = null;
  constructor(options) {
    this.configStore = options?.configStore ?? new LayeredConfigStore();
    this.defaultVerificationCommand = options?.defaultVerificationCommand;
  }
  getLatestRunId() {
    return this.latestRunId;
  }
  listRunIds() {
    return [...this.sessions.keys()];
  }
  getSession(runId) {
    const id = runId ?? this.latestRunId;
    if (!id) {
      throw new RecordNotFoundError("No active AI Team run found");
    }
    const session = this.sessions.get(id);
    if (!session) {
      throw new RecordNotFoundError(`Run session not found: ${id}`);
    }
    return session;
  }
  subscribe(listener) {
    this.subscribers.add(listener);
    return () => {
      this.subscribers.delete(listener);
    };
  }
  emitUpdate(update) {
    for (const sub of this.subscribers) {
      try {
        sub(update);
      } catch {
      }
    }
  }
  resolveSlotId(profile, agentId, role) {
    if (profile.models.agent_overrides[agentId]) {
      return profile.models.agent_overrides[agentId];
    }
    if (profile.models.role_overrides[role]) {
      return profile.models.role_overrides[role];
    }
    if (role === "developer" && profile.models.role_overrides.dev) {
      return profile.models.role_overrides.dev;
    }
    return profile.models.default_slot_id;
  }
  materializeDynamicSlots(existingSlots, referencedSlotIds) {
    const byId = new Map(existingSlots.map((s) => [s.slot_id, s]));
    const dshBase = existingSlots.find(
      (s) => s.kind === "harness_cli" && s.harness_type === "deepseek_harness"
    );
    const codexBase = existingSlots.find(
      (s) => s.kind === "harness_cli" && s.harness_type === "codex_cli"
    );
    for (const sid of referencedSlotIds) {
      if (byId.has(sid)) continue;
      if (sid === "deepseek-harness-local") {
        byId.set(
          sid,
          HarnessCliSlotSchema.parse({
            kind: "harness_cli",
            slot_id: sid,
            harness_type: "deepseek_harness",
            command: dshBase?.command ?? "dsh",
            model: dshBase?.model ?? "deepseek-reasoner",
            env_refs: dshBase?.env_refs ?? {}
          })
        );
        continue;
      }
      if (sid === "codex-cli-local") {
        byId.set(
          sid,
          HarnessCliSlotSchema.parse({
            kind: "harness_cli",
            slot_id: sid,
            harness_type: "codex_cli",
            command: codexBase?.command ?? "codex",
            model: codexBase?.model ?? "gpt-5.4",
            env_refs: codexBase?.env_refs ?? {}
          })
        );
        continue;
      }
      const parsed = parseDynamicSlotId(sid);
      if (!parsed) continue;
      if (parsed.platform === "deepseek_harness") {
        byId.set(
          sid,
          HarnessCliSlotSchema.parse({
            kind: "harness_cli",
            slot_id: sid,
            harness_type: "deepseek_harness",
            command: dshBase?.command ?? "dsh",
            provider: parsed.providerId,
            model: parsed.modelId,
            env_refs: dshBase?.env_refs ?? {}
          })
        );
      } else if (parsed.platform === "codex_cli") {
        byId.set(
          sid,
          HarnessCliSlotSchema.parse({
            kind: "harness_cli",
            slot_id: sid,
            harness_type: "codex_cli",
            command: codexBase?.command ?? "codex",
            provider: parsed.providerId,
            model: parsed.modelId,
            env_refs: codexBase?.env_refs ?? {}
          })
        );
      } else if (parsed.platform === "openai_compatible") {
        const baseApi = byId.get(parsed.providerId);
        if (baseApi && baseApi.kind === "openai_compatible") {
          byId.set(sid, { ...baseApi, slot_id: sid, model: parsed.modelId });
        }
      }
    }
    if (!byId.has("default-mock")) {
      byId.set("default-mock", MockSlotSchema.parse({}));
    }
    return byId;
  }
  async startRun(options) {
    const repoRoot = path20.resolve(options.repoRoot);
    const runner = new GitRunner();
    await ensureRuntimeExcluded(repoRoot, runner);
    const { sourceBranch, sourceHeadSha, integrationSha } = await ensureIntegrationBranch(
      repoRoot,
      "team/integration",
      runner
    );
    const lock = new RuntimeLock(path20.join(repoRoot, RUNTIME_DIR_NAME, "runtime.lock"));
    lock.acquire();
    const db = new Database(path20.join(repoRoot, RUNTIME_DIR_NAME, "state.db"));
    try {
      db.connect();
      const store = new StateRepository(db);
      const { profile, slots, snapshotJson } = this.configStore.buildFrozenSnapshot(repoRoot);
      const referencedSids = /* @__PURE__ */ new Set([
        profile.models.default_slot_id,
        ...Object.values(profile.models.role_overrides),
        ...Object.values(profile.models.agent_overrides)
      ]);
      for (const cr of profile.custom_roles) {
        if (cr.slot_id && cr.slot_id !== "inherit") referencedSids.add(cr.slot_id);
      }
      const slotsById = this.materializeDynamicSlots(slots, referencedSids);
      const usesExternal = !options.adapterOverride && [...referencedSids].some((sid) => {
        const slot = slotsById.get(sid);
        return slot !== void 0 && slot.kind !== "mock";
      });
      const runId = `run-${randomUUID8().replace(/-/g, "").slice(0, 8)}`;
      store.createRun({
        runId,
        goal: options.goal,
        repoRoot,
        sourceBranch,
        sourceHeadSha,
        profileSnapshot: snapshotJson,
        status: "running",
        actor: "human"
      });
      store.appendRevision({
        runId,
        gitSha: integrationSha,
        parentSha: null,
        contractEpoch: 1,
        summary: "Initial integration baseline",
        rationale: `Derived from ${sourceBranch} for goal: ${options.goal}`
      });
      const worktrees = new WorktreeManager(runner);
      const scopeGuard = new ScopeGuard(runner);
      const verifier = new ShadowVerifier(worktrees);
      const tokens = new TurnTokenRegistry();
      const detectedVerify = !options.verificationCommand && !this.defaultVerificationCommand ? detectProjectVerificationCommand(repoRoot) : null;
      const verifyCmd = options.verificationCommand ?? this.defaultVerificationCommand ?? detectedVerify?.command ?? [process.execPath, "-e", "process.exit(0)"];
      if (detectedVerify) {
        store.recordEvent(runId, "VerificationCommandDetected", "orchestrator", {
          payload: {
            command: [...detectedVerify.command],
            detected_from: detectedVerify.detectedFrom
          }
        });
      }
      const bus = new CollaborationBus({
        repoRoot,
        runId,
        store,
        profile,
        worktrees,
        scopeGuard,
        verifier,
        runner,
        defaultVerificationCommand: verifyCmd
      });
      const mcpServer = new McpCollaborationServer({ bus, tokens });
      let mcpBridge;
      let mcpEndpoint = "in-process://mcp";
      if (usesExternal || options.startHttpMcp) {
        mcpBridge = new McpHttpBridge(mcpServer, 0);
        mcpEndpoint = await mcpBridge.start();
      }
      const adaptersBySlot = /* @__PURE__ */ new Map();
      if (options.adapterOverride) {
        adaptersBySlot.set("default-override", options.adapterOverride);
      } else {
        for (const [sid, slot] of slotsById.entries()) {
          adaptersBySlot.set(sid, buildAdapterForSlot(slot, mcpServer));
        }
      }
      const defaultSlotKey = options.adapterOverride ? "default-override" : profile.models.default_slot_id;
      const agentSlotMap = /* @__PURE__ */ new Map();
      const router = new AdapterRouter({
        adaptersBySlot,
        agentSlotMap,
        defaultSlotId: defaultSlotKey
      });
      const mergeGate = new MergeGate({ repoRoot, store, verifier, worktrees, runner });
      const scheduler = new WakeupScheduler({
        repoRoot,
        runId,
        store,
        profile,
        bus,
        tokens,
        adapter: router,
        worktrees,
        mergeGate,
        verificationCommand: verifyCmd,
        mcpEndpoint,
        runner,
        extraMcpResolver: (ids, reg) => resolveHostAndRegistryMcps(ids, reg, { repoRoot }),
        onStateChange: () => {
          const snap2 = this.getSnapshot(runId);
          this.emitUpdate({ type: "snapshot", runId, snapshot: snap2 });
        },
        onLiveEvent: (agentId, event) => {
          this.emitUpdate({ type: "agent_event", runId, agentId, event });
        }
      });
      const session = {
        runId,
        repoRoot,
        profile,
        lock,
        db,
        store,
        runner,
        worktrees,
        scopeGuard,
        verifier,
        bus,
        tokens,
        mcpServer,
        router,
        scheduler,
        slotsById,
        mcpBridge,
        closed: false
      };
      this.sessions.set(runId, session);
      this.latestRunId = runId;
      const isolationMode = profile.policy.isolation_mode;
      const spawnAgent = async (input) => {
        const { worktreePath, branchName } = await worktrees.createAgentWorktree(repoRoot, {
          agentId: input.agentId,
          integrationSha,
          writeScope: input.writeScope,
          contractPaths: input.readContracts ?? [],
          isolationMode,
          hideTests: input.hideTests
        });
        const slotId = options.adapterOverride ? "default-override" : input.slotOverride ?? this.resolveSlotId(profile, input.agentId, input.role);
        router.registerAgentSlot(input.agentId, slotId);
        return store.createAgent({
          agentId: input.agentId,
          runId,
          role: input.role,
          moduleId: input.moduleId ?? null,
          slotId,
          worktreePath,
          branchName,
          currentRevId: 1,
          lastGreenSha: integrationSha,
          writeScope: input.writeScope,
          readContracts: input.readContracts ?? []
        });
      };
      for (let i = 1; i <= profile.roles.architect; i += 1) {
        await spawnAgent({
          agentId: `architect-${i}`,
          role: "architect",
          writeScope: ["contracts/**", "docs/**"],
          hideTests: false
        });
      }
      for (let i = 1; i <= profile.roles.qa; i += 1) {
        await spawnAgent({
          agentId: `qa-${i}`,
          role: "qa",
          writeScope: ["tests/**"],
          hideTests: false
        });
      }
      for (let i = 1; i <= profile.roles.reviewer; i += 1) {
        await spawnAgent({
          agentId: `reviewer-${i}`,
          role: "reviewer",
          writeScope: [],
          hideTests: false
        });
      }
      for (const cr of profile.custom_roles) {
        const mappedRole = cr.stage === "develop" ? "developer" : cr.stage === "verify" ? "qa" : "reviewer";
        for (let i = 1; i <= cr.count; i += 1) {
          await spawnAgent({
            agentId: `${cr.role_id}-${i}`,
            role: mappedRole,
            moduleId: cr.stage === "develop" ? cr.role_id : null,
            writeScope: cr.write_scope,
            hideTests: cr.stage === "develop" ? profile.policy.hide_tests_from_devs : false,
            slotOverride: cr.slot_id && cr.slot_id !== "inherit" ? cr.slot_id : null
          });
        }
      }
      bus.setPlanApprovedCallback(async (initialTickets) => {
        const modules = store.listModules(runId);
        const existingAgents = new Set(store.listAgents(runId).map((a) => a.agentId));
        const latestSha = await runner.revParse(
          repoRoot,
          `refs/heads/${store.getRun(runId).integrationBranch}`
        );
        const spawned = [];
        for (const mod of modules) {
          const count = profile.roles.module_overrides[mod.moduleId] ?? profile.roles.dev_per_module;
          for (let i = 1; i <= count; i += 1) {
            const devId = `dev-${mod.moduleId}-${i}`;
            if (existingAgents.has(devId)) continue;
            await spawnAgent({
              agentId: devId,
              role: "developer",
              moduleId: mod.moduleId,
              writeScope: mod.writeScope,
              readContracts: mod.contractPaths,
              hideTests: profile.policy.hide_tests_from_devs
            });
            existingAgents.add(devId);
            spawned.push(devId);
          }
        }
        const latestRev = store.getLatestRevision(runId)?.revId ?? 1;
        const epoch = store.getRun(runId).contractEpoch;
        for (const rawT of initialTickets) {
          const modId = typeof rawT.module_id === "string" ? rawT.module_id : null;
          const assignee = typeof rawT.to_agent === "string" ? rawT.to_agent : modId ? `dev-${modId}-1` : spawned[0];
          if (!assignee || !existingAgents.has(assignee)) continue;
          const tid = `T-${randomUUID8().replace(/-/g, "").slice(0, 8)}`;
          store.createTicket({
            ticketId: tid,
            runId,
            kind: "feature",
            title: String(rawT.title ?? `Implement ${modId ?? "task"}`),
            objective: String(rawT.objective ?? rawT.title ?? "Implement assigned module"),
            moduleId: modId,
            creatorAgentId: "architect-1",
            assigneeAgentId: assignee,
            basedOnRevId: latestRev,
            basedOnSha: latestSha,
            contractEpoch: epoch,
            state: "In_Progress",
            actor: "architect-1"
          });
          scheduler.enqueueWake(assignee, `plan_ticket:${tid}`);
        }
        this.emitUpdate({ type: "snapshot", runId, snapshot: this.getSnapshot(runId) });
        return spawned;
      });
      scheduler.enqueueWake("architect-1", "run_started");
      if (options.autoDrain) {
        await this.drainWithQaGate(session);
      } else if (options.runInBackground) {
        void this.drainWithQaGate(session).then(() => {
          this.emitUpdate({ type: "snapshot", runId, snapshot: this.getSnapshot(runId) });
        }).catch((err) => {
          store.recordEvent(runId, "BackgroundRunError", "orchestrator", {
            payload: { error: err instanceof Error ? err.message : String(err) }
          });
        });
      }
      const snap = this.getSnapshot(runId);
      this.emitUpdate({ type: "snapshot", runId, snapshot: snap });
      return snap;
    } catch (err) {
      db.close();
      lock.release();
      throw err;
    }
  }
  /**
   * Drain scheduled turns & merges, then automatically trigger post-merge QA acceptance
   * whenever all feature/bug tickets have merged and configured QA/verify agents haven't
   * signed off on the latest revision yet.
   */
  async drainWithQaGate(session, maxQaCycles = 6) {
    for (let cycle = 0; cycle < maxQaCycles; cycle += 1) {
      await session.scheduler.runUntilIdle();
      const run = session.store.getRun(session.runId);
      if (run.status !== "running") return;
      if (session.store.listOpenDecisions(session.runId).length > 0) return;
      const tickets = session.store.listTickets(session.runId);
      if (tickets.length === 0) return;
      const workTickets = tickets.filter((t) => t.kind === "feature" || t.kind === "bug");
      const allWorkTerminal = workTickets.length > 0 && workTickets.every(
        (t) => t.state === "Merged" || t.state === "Auto_Closed_Stale" || t.state === "Cancelled"
      );
      if (!allWorkTerminal || !workTickets.some((t) => t.state === "Merged")) {
        return;
      }
      const qaAgents = session.store.listAgents(session.runId).filter((a) => a.role === "qa");
      if (qaAgents.length === 0) {
        session.store.updateRunStatus(session.runId, "awaiting_delivery", "orchestrator");
        this.emitUpdate({
          type: "snapshot",
          runId: session.runId,
          snapshot: this.getSnapshot(session.runId)
        });
        return;
      }
      const latestRev = session.store.getLatestRevision(session.runId);
      const latestRevId = latestRev?.revId ?? 1;
      const latestSha = latestRev?.gitSha ?? await session.runner.revParse(
        session.repoRoot,
        `refs/heads/${run.integrationBranch}`
      );
      const signedOffOnLatest = new Set(
        session.store.listEvents(session.runId).filter((e) => e.eventType === "QaSignedOff" && e.revId === latestRevId && e.agentId).map((e) => e.agentId)
      );
      const pendingQa = qaAgents.filter((a) => !signedOffOnLatest.has(a.agentId));
      if (pendingQa.length === 0) {
        session.store.updateRunStatus(session.runId, "awaiting_delivery", "orchestrator");
        this.emitUpdate({
          type: "snapshot",
          runId: session.runId,
          snapshot: this.getSnapshot(session.runId)
        });
        return;
      }
      let dispatchedAny = false;
      for (const qa of pendingQa) {
        const existingOpen = tickets.find(
          (t) => t.kind === "review" && t.assigneeAgentId === qa.agentId && t.basedOnRevId === latestRevId && t.state !== "Merged" && t.state !== "Cancelled"
        );
        if (!existingOpen) {
          const tid = `QA-${randomUUID8().replace(/-/g, "").slice(0, 8)}`;
          const revisionsSummary = session.store.listRevisions(session.runId).slice(1).map((r) => `v${r.revId} (${r.sourceAgentId ?? "dev"}): ${r.summary}`).join("; ");
          session.store.createTicket({
            ticketId: tid,
            runId: session.runId,
            kind: "review",
            title: `QA \u96C6\u6210\u56DE\u5F52\u9A8C\u6536 (v${latestRevId})`,
            objective: `Verify integrated build at v${latestRevId} (${revisionsSummary || "latest merges"}). Run real tests/MCP tools; call report_bug for any defect, or call signoff_qa(ticket_id="${tid}", passed=true, summary=...) once clean.`,
            creatorAgentId: "system",
            assigneeAgentId: qa.agentId,
            basedOnRevId: latestRevId,
            basedOnSha: latestSha,
            contractEpoch: run.contractEpoch,
            state: "In_Progress",
            actor: "orchestrator"
          });
          const threadId = `TH-${randomUUID8().replace(/-/g, "").slice(0, 8)}`;
          session.store.createThread({
            threadId,
            runId: session.runId,
            kind: "review",
            topic: `QA Acceptance v${latestRevId} (${tid})`,
            relatedTicketId: tid,
            maxRounds: session.profile.policy.max_debate_rounds,
            actor: "orchestrator"
          });
          session.store.appendMessage({
            threadId,
            runId: session.runId,
            senderId: "system",
            recipientId: qa.agentId,
            kind: "system",
            stance: "neutral",
            content: `[${tid}] All development tickets merged through v${latestRevId}. Please run acceptance verification and call signoff_qa or report_bug.`,
            basedOnRevId: latestRevId
          });
          session.scheduler.enqueueWake(qa.agentId, `qa_acceptance:${tid}`);
          dispatchedAny = true;
        }
      }
      this.emitUpdate({
        type: "snapshot",
        runId: session.runId,
        snapshot: this.getSnapshot(session.runId)
      });
      if (!dispatchedAny) {
        return;
      }
    }
  }
  getSnapshot(runId) {
    const session = this.getSession(runId);
    const { store } = session;
    const run = store.getRun(session.runId);
    const modules = store.listModules(session.runId);
    const agents = store.listAgents(session.runId);
    const tickets = store.listTickets(session.runId);
    const rawThreads = store.listThreads(session.runId);
    const threads = rawThreads.map((th) => ({
      ...th,
      messages: store.listThreadMessages(th.threadId)
    }));
    const openDecisions = store.listOpenDecisions(session.runId);
    const revisions = store.listRevisions(session.runId);
    const recentEvents = store.listEvents(session.runId).slice(-80);
    const timelineMarkdown = renderWhiteboxTimelineMarkdown(store, session.runId);
    return {
      run,
      modules,
      agents,
      tickets,
      threads,
      openDecisions,
      revisions,
      recentEvents,
      timelineMarkdown
    };
  }
  async resolveDecision(input) {
    const session = this.getSession(input.runId);
    await session.bus.resolveHumanDecision({
      decisionId: input.decisionId,
      chosenOption: input.chosenOption,
      humanGuidance: input.humanGuidance ?? null
    });
    if (input.autoDrain ?? true) {
      await this.drainWithQaGate(session);
    }
    const snap = this.getSnapshot(session.runId);
    this.emitUpdate({ type: "snapshot", runId: session.runId, snapshot: snap });
    return snap;
  }
  async interjectHuman(input) {
    const session = this.getSession(input.runId);
    await session.bus.interjectHuman(input.threadId, input.content);
    for (const ag of session.store.listAgents(session.runId)) {
      if (ag.state === "Working") {
        await session.router.steerTurn(session.runId, ag.agentId, input.content).catch(() => false);
      }
    }
    if (input.autoDrain) {
      await this.drainWithQaGate(session);
    }
    const snap = this.getSnapshot(session.runId);
    this.emitUpdate({ type: "snapshot", runId: session.runId, snapshot: snap });
    return snap;
  }
  async pauseRun(runId) {
    const session = this.getSession(runId);
    session.store.updateRunStatus(session.runId, "paused", "human");
    await session.scheduler.cancelAllActiveTurns();
    const snap = this.getSnapshot(session.runId);
    this.emitUpdate({ type: "snapshot", runId: session.runId, snapshot: snap });
    return snap;
  }
  async resumeRun(runId, autoDrain = false) {
    const session = this.getSession(runId);
    session.store.updateRunStatus(session.runId, "running", "human");
    for (const ag of session.store.listAgents(session.runId)) {
      if (ag.state === "Idle") {
        session.scheduler.enqueueWake(ag.agentId, "run_resumed");
      }
    }
    if (autoDrain) {
      await this.drainWithQaGate(session);
    }
    const snap = this.getSnapshot(session.runId);
    this.emitUpdate({ type: "snapshot", runId: session.runId, snapshot: snap });
    return snap;
  }
  async stopRun(runId) {
    const session = this.getSession(runId);
    session.store.updateRunStatus(session.runId, "stopped", "human");
    await session.scheduler.cancelAllActiveTurns();
    const snap = this.getSnapshot(session.runId);
    this.emitUpdate({ type: "snapshot", runId: session.runId, snapshot: snap });
    return snap;
  }
  async getRevisionDiff(runId, revId) {
    const session = this.getSession(runId);
    const rev = session.store.getRevision(revId);
    return getRevisionDiff(session.repoRoot, {
      gitSha: rev.gitSha,
      parentSha: rev.parentSha,
      runner: session.runner
    });
  }
  /** Detect and recover an unfinished run in `<repo>/.ai_team/state.db` via 6-step CrashRecovery. */
  async resumeExistingRun(repoRoot, options) {
    const resolvedRoot = path20.resolve(repoRoot);
    const dbPath = path20.join(resolvedRoot, RUNTIME_DIR_NAME, "state.db");
    if (!fs17.existsSync(dbPath)) return null;
    const lock = new RuntimeLock(path20.join(resolvedRoot, RUNTIME_DIR_NAME, "runtime.lock"));
    lock.acquire();
    const db = new Database(dbPath);
    try {
      db.connect();
      const store = new StateRepository(db);
      const activeRun = store.findActiveRun(resolvedRoot);
      if (!activeRun) {
        db.close();
        lock.release();
        return null;
      }
      const runner = new GitRunner();
      const worktrees = new WorktreeManager(runner);
      const scopeGuard = new ScopeGuard(runner);
      const recovery = new CrashRecovery({
        repoRoot: resolvedRoot,
        store,
        lock,
        worktrees,
        scopeGuard,
        runner
      });
      const report = await recovery.reconcile(activeRun.runId);
      let profile;
      try {
        const parsedSnap = JSON.parse(activeRun.profileSnapshot);
        profile = TeamProfileSchema.parse(parsedSnap.profile ?? {});
      } catch {
        profile = this.configStore.loadProfile(resolvedRoot);
      }
      const slots = this.configStore.loadGlobalConfig().slots;
      const referencedSids = /* @__PURE__ */ new Set([
        profile.models.default_slot_id,
        ...Object.values(profile.models.role_overrides),
        ...Object.values(profile.models.agent_overrides)
      ]);
      const slotsById = this.materializeDynamicSlots(slots, referencedSids);
      const verifier = new ShadowVerifier(worktrees);
      const tokens = new TurnTokenRegistry();
      const detectedVerify = !options?.verificationCommand && !this.defaultVerificationCommand ? detectProjectVerificationCommand(resolvedRoot) : null;
      const verifyCmd = options?.verificationCommand ?? this.defaultVerificationCommand ?? detectedVerify?.command ?? [process.execPath, "-e", "process.exit(0)"];
      const bus = new CollaborationBus({
        repoRoot: resolvedRoot,
        runId: activeRun.runId,
        store,
        profile,
        worktrees,
        scopeGuard,
        verifier,
        runner,
        defaultVerificationCommand: verifyCmd
      });
      const mcpServer = new McpCollaborationServer({ bus, tokens });
      const adaptersBySlot = /* @__PURE__ */ new Map();
      if (options?.adapterOverride) {
        adaptersBySlot.set("default-override", options.adapterOverride);
      } else {
        for (const [sid, slot] of slotsById.entries()) {
          adaptersBySlot.set(sid, buildAdapterForSlot(slot, mcpServer));
        }
      }
      const agentSlotMap = new Map(
        store.listAgents(activeRun.runId).map((a) => [a.agentId, options?.adapterOverride ? "default-override" : a.slotId])
      );
      const router = new AdapterRouter({
        adaptersBySlot,
        agentSlotMap,
        defaultSlotId: options?.adapterOverride ? "default-override" : profile.models.default_slot_id
      });
      const mergeGate = new MergeGate({
        repoRoot: resolvedRoot,
        store,
        verifier,
        worktrees,
        runner
      });
      const scheduler = new WakeupScheduler({
        repoRoot: resolvedRoot,
        runId: activeRun.runId,
        store,
        profile,
        bus,
        tokens,
        adapter: router,
        worktrees,
        mergeGate,
        verificationCommand: verifyCmd,
        mcpEndpoint: "in-process://mcp",
        runner,
        extraMcpResolver: (ids, reg) => resolveHostAndRegistryMcps(ids, reg, { repoRoot: resolvedRoot }),
        onStateChange: () => {
          const snap = this.getSnapshot(activeRun.runId);
          this.emitUpdate({ type: "snapshot", runId: activeRun.runId, snapshot: snap });
        },
        onLiveEvent: (agentId, event) => {
          this.emitUpdate({ type: "agent_event", runId: activeRun.runId, agentId, event });
        }
      });
      const session = {
        runId: activeRun.runId,
        repoRoot: resolvedRoot,
        profile,
        lock,
        db,
        store,
        runner,
        worktrees,
        scopeGuard,
        verifier,
        bus,
        tokens,
        mcpServer,
        router,
        scheduler,
        slotsById,
        closed: false
      };
      this.sessions.set(activeRun.runId, session);
      this.latestRunId = activeRun.runId;
      const snapshot = this.getSnapshot(activeRun.runId);
      this.emitUpdate({ type: "snapshot", runId: activeRun.runId, snapshot });
      return { report, snapshot };
    } catch (err) {
      db.close();
      lock.release();
      throw err;
    }
  }
  async deliverToMain(runId) {
    const session = this.getSession(runId);
    const run = session.store.getRun(session.runId);
    const deliveredSha = await deliverToTargetBranch(session.repoRoot, {
      targetBranch: run.sourceBranch,
      integrationBranch: run.integrationBranch,
      runner: session.runner
    });
    session.store.updateRunStatus(session.runId, "delivered", "human");
    const snap = this.getSnapshot(session.runId);
    this.emitUpdate({ type: "snapshot", runId: session.runId, snapshot: snap });
    return { deliveredSha, snapshot: snap };
  }
  async closeRun(runId) {
    const session = this.getSession(runId);
    if (session.closed) return;
    session.closed = true;
    await session.router.dispose();
    if (session.mcpBridge) {
      await session.mcpBridge.stop();
    }
    session.db.close();
    session.lock.release();
  }
  async closeAll() {
    for (const id of [...this.sessions.keys()]) {
      await this.closeRun(id);
    }
  }
};

// ts/src/codex-plugin/desktop-notify.ts
import { spawn as spawn6 } from "node:child_process";
function sanitizeForShell(raw) {
  return raw.replace(/[\r\n"'`$\\<>|;&]/g, " ").replace(/\s+/g, " ").trim().slice(0, 140);
}
function sendDesktopNotification(title, body, options) {
  if (options?.enabled === false) return;
  if (process.env.VITEST || process.env.AI_TEAM_NO_NOTIFY === "1") return;
  const safeTitle = sanitizeForShell(title) || "AI Team";
  const safeBody = sanitizeForShell(body) || "\u7B49\u5F85\u4F60\u7684\u786E\u8BA4";
  try {
    let child;
    if (process.platform === "win32") {
      const psScript = [
        "Add-Type -AssemblyName System.Windows.Forms | Out-Null;",
        "Add-Type -AssemblyName System.Drawing | Out-Null;",
        "$n = New-Object System.Windows.Forms.NotifyIcon;",
        "$n.Icon = [System.Drawing.SystemIcons]::Information;",
        "$n.Visible = $true;",
        `$n.ShowBalloonTip(5000, '${safeTitle.replace(/'/g, "")}', '${safeBody.replace(/'/g, "")}', [System.Windows.Forms.ToolTipIcon]::Info);`,
        "Start-Sleep -Milliseconds 1200;",
        "$n.Dispose();"
      ].join(" ");
      child = spawn6("powershell.exe", ["-NoProfile", "-WindowStyle", "Hidden", "-Command", psScript], {
        shell: false,
        windowsHide: true,
        stdio: "ignore"
      });
      setTimeout(() => {
        if (!child.killed) child.kill();
      }, 4500).unref();
    } else if (process.platform === "darwin") {
      const script = `display notification "${safeBody}" with title "${safeTitle}"`;
      child = spawn6("osascript", ["-e", script], { shell: false, stdio: "ignore" });
    } else {
      child = spawn6("notify-send", [safeTitle, safeBody], { shell: false, stdio: "ignore" });
    }
    child.on("error", () => {
    });
    child.unref();
  } catch {
  }
}

// ts/src/codex-plugin/elicitation-flow.ts
function buildDecisionMessage(decision, snap) {
  const lines = [`\u3010AI Team \u7B49\u5F85\u4F60\u62CD\u677F\u3011${decision.title}`, decision.summary];
  if (snap.modules.length > 0) {
    lines.push(
      `\u6A21\u5757\u8FB9\u754C: ${snap.modules.map((m) => `${m.moduleId}(${m.writeScope.join(",")})`).join(" | ")}`
    );
  }
  return lines.join("\n").slice(0, 1200);
}
function isReadyForMainDelivery(snap, requireDeliveryApproval) {
  if (!requireDeliveryApproval) return false;
  if (snap.openDecisions.length > 0 || snap.revisions.length === 0) return false;
  if (snap.run.status === "delivered" || snap.run.status === "stopped" || snap.run.status === "failed") {
    return false;
  }
  const anyActive = snap.agents.some((a) => a.state === "Working" || a.state === "Waiting");
  return !anyActive;
}
async function driveElicitationCheckpoints(options) {
  let snap = options.initialSnapshot;
  let elicitedDecisions = 0;
  const maxRounds = options.maxRounds ?? 6;
  const canElicit = Boolean(options.clientSupportsElicitation && options.requestClient);
  for (let round = 0; round < maxRounds; round += 1) {
    if (snap.openDecisions.length > 0) {
      const decision = snap.openDecisions[0];
      sendDesktopNotification("AI Team \u7B49\u5F85\u4F60\u62CD\u677F", decision.title, {
        enabled: options.enableDesktopNotify
      });
      if (!canElicit || !options.requestClient) {
        return { snapshot: snap, elicitedDecisions };
      }
      options.onProgress?.(`\u{1F514} \u7B49\u5F85\u4F60\u5728 Codex \u5F39\u7A97\u786E\u8BA4: ${decision.title}`);
      let resp;
      try {
        resp = await options.requestClient(
          "elicitation/create",
          {
            mode: "form",
            message: buildDecisionMessage(decision, snap),
            requestedSchema: {
              type: "object",
              properties: {
                option: {
                  type: "string",
                  title: "\u9009\u62E9\u88C1\u51B3",
                  enum: decision.options.length > 0 ? [...decision.options] : ["approve_plan", "reject_plan"]
                },
                guidance: {
                  type: "string",
                  title: "\u8865\u5145\u610F\u89C1\u6216\u4FEE\u6539\u8BF4\u660E\uFF08\u53EF\u9009\uFF09"
                }
              },
              required: ["option"]
            }
          },
          6e5
        );
      } catch {
        return { snapshot: snap, elicitedDecisions };
      }
      if (resp.action !== "accept" || typeof resp.content !== "object" || resp.content === null) {
        return { snapshot: snap, elicitedDecisions };
      }
      const content = resp.content;
      const chosenOption = String(content.option ?? "").trim();
      if (!chosenOption) {
        return { snapshot: snap, elicitedDecisions };
      }
      const guidance = typeof content.guidance === "string" && content.guidance.trim() ? content.guidance.trim() : null;
      elicitedDecisions += 1;
      options.onProgress?.(`\u{1F44D} \u5DF2\u6536\u5230\u4F60\u7684\u62CD\u677F (${chosenOption})\uFF0C\u56E2\u961F\u7EE7\u7EED\u63A8\u8FDB...`);
      snap = await options.orchestrator.resolveDecision({
        runId: snap.run.runId,
        decisionId: decision.decisionId,
        chosenOption,
        humanGuidance: guidance,
        autoDrain: true
      });
      continue;
    }
    const session = options.orchestrator.getSession(snap.run.runId);
    if (isReadyForMainDelivery(snap, session.profile.policy.require_delivery_approval)) {
      const latestRev = snap.revisions[snap.revisions.length - 1];
      sendDesktopNotification(
        "AI Team \u9A8C\u6536\u5B8C\u6210\uFF0C\u7B49\u5F85\u4EA4\u4ED8\u4E3B\u5206\u652F",
        `\u5DF2\u751F\u6210 v${latestRev.revId}\uFF0C\u7B49\u5F85\u4F60\u786E\u8BA4\u5408\u5E76\u81F3 ${snap.run.sourceBranch}`,
        { enabled: options.enableDesktopNotify }
      );
      if (canElicit && options.requestClient) {
        options.onProgress?.(`\u{1F680} \u5168\u90E8\u9A8C\u6536\u901A\u8FC7 (v${latestRev.revId})\uFF0C\u7B49\u5F85\u786E\u8BA4\u4EA4\u4ED8\u81F3 ${snap.run.sourceBranch}...`);
        try {
          const resp = await options.requestClient(
            "elicitation/create",
            {
              mode: "form",
              message: `\u3010AI Team \u5168\u90E8\u9A8C\u6536\u901A\u8FC7\u3011\u96C6\u6210\u5206\u652F ${snap.run.integrationBranch} \u5DF2\u5B8C\u6210 ${snap.revisions.length} \u4E2A\u5DF2\u9A8C\u8BC1\u7248\u672C\uFF08\u6700\u65B0 v${latestRev.revId}\uFF09\u3002\u662F\u5426\u7ACB\u5373\u5408\u5E76\u4EA4\u4ED8\u5230\u4E3B\u5206\u652F ${snap.run.sourceBranch}\uFF1F`,
              requestedSchema: {
                type: "object",
                properties: {
                  action: {
                    type: "string",
                    title: "\u4EA4\u4ED8\u786E\u8BA4",
                    enum: ["deliver_to_main", "review_diff_first"]
                  }
                },
                required: ["action"]
              }
            },
            6e5
          );
          const content = typeof resp.content === "object" && resp.content !== null ? resp.content : {};
          if (resp.action === "accept" && content.action === "deliver_to_main") {
            const { deliveredSha, snapshot } = await options.orchestrator.deliverToMain(snap.run.runId);
            return {
              snapshot,
              elicitedDecisions: elicitedDecisions + 1,
              delivered: { deliveredSha, targetBranch: snapshot.run.sourceBranch }
            };
          }
        } catch {
        }
      }
    }
    break;
  }
  return { snapshot: snap, elicitedDecisions };
}

// ts/src/codex-plugin/local-console-server.ts
import http2 from "node:http";

// ts/src/codex-plugin/mcp-app-room.ts
var MCP_APP_ROOM_JS = `
  const STATE_CN = {
    Working: ["\u8FDB\u884C\u4E2D", "ok"],
    Waiting: ["\u7B49\u5F85\u534F\u4F5C", "info"],
    Idle: ["\u5F85\u547D", ""],
    Blocked_Human: ["\u7B49\u5F85\u4F60\u62CD\u677F", "warn"],
    Done: ["\u5DF2\u5B8C\u6210", "ok"],
    Error: ["\u9700\u5173\u6CE8", "danger"],
  };
  const ROLE_CN = { architect: "\u67B6\u6784\u5E08", developer: "\u5F00\u53D1", dev: "\u5F00\u53D1", qa: "\u6D4B\u8BD5 QA", reviewer: "\u5BA1\u67E5" };
  const KEY_RE = /(\u9009\u578B|\u67B6\u6784|\u63A5\u53E3|\u5951\u7EA6|\u65B9\u6848|\u6743\u8861|\u8C03\u6574|\u91CD\u6784|\u517C\u5BB9|\u98CE\u9669|\u6027\u80FD|\u5B89\u5168|\u62C6\u5206|\u653E\u5F03|\u6539\u7528|\u91C7\u7528|\u53CD\u5BF9|\u5206\u6B67|trade-?off|schema|contract|breaking|refactor|migrate|decision|proposal|reject)/i;

  function isKeyMsg(m) {
    return m.stance === "disagree" || m.stance === "proposal" || m.kind === "contract" || m.kind === "bug" || m.kind === "human_interject" || KEY_RE.test(m.content || "");
  }

  function computeStageIndex(snap) {
    if (!snap?.run) return -1;
    if (snap.run.status === "delivered") return 4;
    const revs = snap.revisions?.length || 0;
    const mods = snap.modules?.length || 0;
    const hasQa = (snap.agents || []).some((a) => (a.role === "qa" || a.role === "reviewer") && a.state === "Working");
    if (revs > 0 && hasQa) return 2;
    if (revs > 0 && (snap.openDecisions?.length || 0) === 0 && !(snap.agents || []).some((a) => a.state === "Working")) return 3;
    if (mods > 0) return 1;
    return 0;
  }

  function renderRoom() {
    const snap = state.snapshot;
    const el = document.getElementById("panel-room");
    if (!el) return;
    const run = snap?.run;

    let html = '<div class="card"><div class="card-head"><h3>\u53D1\u8D77\u65B0\u4EFB\u52A1</h3><span class="muted">\u67B6\u6784\u5148\u884C \xB7 \u7269\u7406\u9694\u79BB \xB7 \u9A8C\u6536\u540E\u4EA4\u4ED8</span></div>' +
      '<div class="grid2"><label class="field">Git \u4ED3\u5E93\u8DEF\u5F84<input id="in-repo" placeholder="\u7559\u7A7A\u9ED8\u8BA4\u5F53\u524D\u5DE5\u4F5C\u533A" /></label>' +
      '<label class="field">\u5F00\u53D1\u76EE\u6807<input id="in-goal" placeholder="\u4F8B\u5982\uFF1A\u5B9E\u73B0\u8BA2\u5355\u5BFC\u51FA\u6A21\u5757\u5E76\u8865\u5168\u5355\u5143\u6D4B\u8BD5" /></label></div>' +
      '<div class="row" style="margin-top:10px"><button type="button" class="primary" id="btn-start">\u542F\u52A8 AI \u56E2\u961F</button>' +
      '<button type="button" id="btn-refresh">\u5237\u65B0\u7B80\u62A5</button></div></div>';

    if (!run) {
      html += '<div class="card muted" style="text-align:center;padding:24px">\u5F53\u524D\u6CA1\u6709\u8FDB\u884C\u4E2D\u7684\u534F\u4F5C\u4EFB\u52A1\u3002\u53EF\u4EE5\u5728\u4E0A\u65B9\u53D1\u8D77\uFF0C\u6216\u76F4\u63A5\u5728 Codex \u5BF9\u8BDD\u4E2D\u4E0B\u8FBE\u76EE\u6807\u3002</div>';
      el.innerHTML = html;
      bindRoomEvents();
      return;
    }

    const stageIdx = computeStageIndex(snap);
    const stageNames = ["1. \u65B9\u6848\u8BBE\u8BA1", "2. \u5E76\u884C\u5F00\u53D1", "3. \u9690\u85CF\u9A8C\u6536\u4E0E QA", "4. \u5BA1\u67E5\u4E0E\u4EA4\u4ED8"];
    html += '<div class="stages-bar">' + stageNames.map((name, i) => {
      const cls = i < stageIdx ? "done" : i === stageIdx ? "active" : "";
      return '<div class="stage-step ' + cls + '">' + (i < stageIdx ? "\u2713 " : i === stageIdx ? "\u25CF " : "") + esc(name) + '</div>';
    }).join("") + '</div>';

    const revs = snap.revisions || [];
    const latestRev = revs.length > 0 ? revs[revs.length - 1].revId : 0;
    const runStatusCls = run.status === "delivered" ? "ok" : run.status === "paused" || run.status.includes("block") ? "warn" : "info";
    html += '<div class="card"><div class="row between">' +
      '<div class="row"><strong>\u4EFB\u52A1\u7B80\u62A5</strong><span class="badge ' + runStatusCls + '">' + esc(run.status) + '</span>' +
      '<span class="muted">\u96C6\u6210\u5206\u652F <span class="mono">' + esc(run.integrationBranch) + '</span> \xB7 v' + esc(latestRev) + '</span></div>' +
      '<div class="row"><button type="button" id="btn-pause">\u6682\u505C</button><button type="button" id="btn-resume">\u7EE7\u7EED</button>' +
      '<button type="button" class="danger" id="btn-stop">\u505C\u6B62</button>' +
      '<button type="button" class="primary" id="btn-deliver">\u786E\u8BA4\u4EA4\u4ED8\u81F3\u4E3B\u5206\u652F</button></div></div>' +
      '<div style="margin-top:8px;font-size:13px">' + esc(run.goal) + '</div></div>';

    const decisions = snap.openDecisions || [];
    if (decisions.length > 0) {
      html += '<div class="card"><div class="card-head"><h3><span class="stage-tag">\u9700\u62CD\u677F</span> \u7B49\u5F85\u4F60\u7684\u51B3\u65AD (' + decisions.length + ')</h3></div>';
      for (const d of decisions) {
        html += '<div class="brief-item warn"><div><strong>' + esc(d.title) + '</strong></div>' +
          '<div class="muted" style="margin-top:3px">' + esc(d.summary) + '</div>' +
          '<input data-guide="' + esc(d.decisionId) + '" placeholder="\u53EF\u9009\uFF1A\u8865\u5145\u4FEE\u6539\u610F\u89C1\u6216\u6280\u672F\u8981\u6C42" style="margin:8px 0" />' +
          '<div class="row">' +
          (d.options || []).map((opt) =>
            '<button type="button" class="primary" data-decide="' + esc(d.decisionId) + '" data-opt="' + esc(opt) + '">' + esc(opt) + '</button>'
          ).join("") + '</div></div>';
      }
      html += '</div>';
    }

    const mods = snap.modules || [];
    const tks = snap.tickets || [];
    if (mods.length > 0 || tks.length > 0) {
      html += '<div class="card"><div class="card-head"><h3>\u6A21\u5757\u8FDB\u5EA6\u4E0E\u4EA4\u4ED8\u7269</h3><span class="muted">' + mods.length + ' \u4E2A\u6A21\u5757 \xB7 ' + tks.length + ' \u9879\u4EFB\u52A1</span></div><div class="grid2">';
      for (const t of tks) {
        const cls = t.state === "Merged" || t.state === "Verified" ? "ok" : t.state.includes("Fail") || t.state.includes("Block") ? "warn" : "info";
        html += '<div class="brief-item"><div class="row between"><strong>' + esc(t.title) + '</strong><span class="badge ' + cls + '">' + esc(t.state) + '</span></div>' +
          '<div class="muted" style="margin-top:3px">\u8D1F\u8D23\uFF1A' + esc(t.assigneeAgentId) + (t.moduleId ? ' \xB7 \u6A21\u5757 ' + esc(t.moduleId) : '') + '</div></div>';
      }
      html += '</div></div>';
    }

    html += '<div class="card"><div class="card-head"><h3>\u56E2\u961F\u6210\u5458\u72B6\u6001</h3><span class="muted">\u5171 ' + (snap.agents?.length || 0) + ' \u4F4D</span></div><div class="grid3">';
    for (const a of snap.agents || []) {
      const [stText, stCls] = STATE_CN[a.state] || [a.state, ""];
      const rLabel = ROLE_CN[a.role] || a.role;
      html += '<div class="brief-item"><div class="row between"><div class="row"><span class="avatar">' + esc(rLabel.slice(0, 1)) + '</span><strong>' + esc(rLabel) + '</strong></div>' +
        '<span class="badge ' + stCls + '">' + esc(stText) + '</span></div>' +
        '<div class="muted" style="margin-top:4px">' + esc(a.agentId) + (a.moduleId ? ' \xB7 ' + esc(a.moduleId) : '') + '</div></div>';
    }
    html += '</div></div>';

    if (revs.length > 0) {
      html += '<div class="card"><div class="card-head"><h3>\u5DF2\u901A\u8FC7\u9A8C\u6536\u7684\u7248\u672C</h3><span class="muted">\u968F\u65F6\u53EF\u5C55\u5F00\u5BA1\u9605 Diff</span></div>';
      for (const r of revs) {
        const revKey = "v" + String(r.revId);
        const diffTxt = state.diffs[revKey];
        html += '<div class="brief-item"><div class="row between">' +
          '<div><strong class="mono">' + esc(revKey) + '</strong> <span class="muted">' + esc(r.summary || r.sourceTicketId || "\u5DF2\u901A\u8FC7\u9690\u85CF\u6D4B\u8BD5") + ' \xB7 ' + esc(r.sourceAgentId || "") + '</span></div>' +
          '<button type="button" data-diff="' + esc(revKey) + '">' + (diffTxt ? "\u6536\u8D77 Diff" : "\u67E5\u770B Diff") + '</button></div>' +
          (diffTxt ? '<div class="diff">' + esc(diffTxt) + '</div>' : '') + '</div>';
      }
      html += '</div>';
    }

    const threads = snap.threads || [];
    html += '<div class="card"><div class="card-head"><h3>\u56E2\u961F\u8BA8\u8BBA\u6458\u8981</h3><span class="muted">\u7A81\u51FA\u5173\u952E\u6280\u672F\u6289\u62E9\uFF0C\u5E38\u89C4\u540C\u6B65\u81EA\u52A8\u6536\u8D77 \xB7 \u652F\u6301\u5B9E\u65F6\u63D2\u8BDD</span></div>';
    if (threads.length === 0) {
      html += '<div class="muted">\u6682\u65E0\u5185\u90E8\u8BA8\u8BBA\u8BB0\u5F55\u3002</div>';
    }
    for (const t of threads.slice(-5)) {
      const msgs = t.messages || [];
      const keyMsgs = msgs.filter(isKeyMsg);
      const routineMsgs = msgs.filter((m) => !isKeyMsg(m));
      html += '<div class="brief-item"><div class="row between" style="margin-bottom:6px"><strong>' + esc(t.topic || "\u534F\u4F5C\u8BA8\u8BBA") + '</strong><span class="badge">' + esc(t.state) + '</span></div>';
      if (keyMsgs.length > 0) {
        for (const m of keyMsgs.slice(-5)) {
          const isWarn = m.stance === "disagree" || m.kind === "bug";
          html += '<div class="brief-item ' + (isWarn ? "warn" : "key") + '">' +
            '<div class="brief-meta"><strong>' + esc(m.senderId) + '</strong>' + (m.recipientId ? '<span class="muted">\u2192 ' + esc(m.recipientId) + '</span>' : '') +
            '<span class="badge ' + (isWarn ? "warn" : "info") + '">' + (isWarn ? "\u5206\u6B67 / \u98CE\u9669" : "\u5173\u952E\u6289\u62E9") + '</span></div>' +
            '<div>' + esc(m.content) + '</div></div>';
        }
      } else if (routineMsgs.length > 0) {
        const latest = routineMsgs[routineMsgs.length - 1];
        html += '<div class="muted">\u6700\u8FD1\u540C\u6B65\uFF08' + esc(latest.senderId) + '\uFF09\uFF1A' + esc(String(latest.content || "").slice(0, 110)) + '</div>';
      }
      if (routineMsgs.length > 0) {
        html += '<details class="fold"><summary>\u5C55\u5F00\u5176\u4F59 ' + routineMsgs.length + ' \u6761\u5E38\u89C4\u540C\u6B65\u8BB0\u5F55</summary>' +
          routineMsgs.slice(-8).map((m) => '<div class="muted" style="padding:3px 0"><strong>' + esc(m.senderId) + '</strong>\uFF1A' + esc(m.content) + '</div>').join("") + '</details>';
      }
      html += '<div class="row" style="margin-top:8px"><input data-interject-in="' + esc(t.threadId) + '" placeholder="\u5411\u56E2\u961F\u5B9E\u65F6\u63D2\u8BDD\uFF08\u8FD0\u884C\u4E2D\u7684 Codex \u6210\u5458\u4F1A\u5373\u65F6\u6536\u5230\uFF09..." style="flex:1" />' +
        '<button type="button" data-interject-btn="' + esc(t.threadId) + '">\u53D1\u9001\u63D2\u8BDD</button></div></div>';
    }
    html += '</div>';
    el.innerHTML = html;
    bindRoomEvents();
  }

  function bindRoomEvents() {
    const runId = state.snapshot?.run?.runId;
    document.getElementById("btn-start")?.addEventListener("click", async () => {
      const goal = document.getElementById("in-goal")?.value?.trim();
      const repo_root = document.getElementById("in-repo")?.value?.trim() || undefined;
      if (!goal) return setToast("\u8BF7\u5148\u586B\u5199\u5F00\u53D1\u76EE\u6807");
      await callTool("ai_team_start", { goal, repo_root, background: true });
      rpcNotify("ui/update-model-context", { content: [{ type: "text", text: "User started AI Team run: " + goal }] });
    });
    document.getElementById("btn-refresh")?.addEventListener("click", () => callTool("ai_team_status", { run_id: runId }));
    document.getElementById("btn-pause")?.addEventListener("click", () => callTool("ai_team_control", { run_id: runId, action: "pause" }));
    document.getElementById("btn-resume")?.addEventListener("click", () => callTool("ai_team_control", { run_id: runId, action: "resume" }));
    document.getElementById("btn-stop")?.addEventListener("click", () => callTool("ai_team_control", { run_id: runId, action: "stop" }));
    document.getElementById("btn-deliver")?.addEventListener("click", () => callTool("ai_team_deliver", { run_id: runId }));

    document.querySelectorAll("[data-decide]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const decision_id = btn.getAttribute("data-decide");
        const option = btn.getAttribute("data-opt");
        const guidance = document.querySelector('[data-guide="' + decision_id + '"]')?.value || "";
        await callTool("ai_team_decide", { run_id: runId, decision_id, option, guidance, background: true });
        rpcNotify("ui/update-model-context", { content: [{ type: "text", text: "User decided " + option + " on " + decision_id }] });
      });
    });

    document.querySelectorAll("[data-interject-btn]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const thread_id = btn.getAttribute("data-interject-btn");
        const input = document.querySelector('[data-interject-in="' + thread_id + '"]');
        const content = input?.value?.trim();
        if (!content) return;
        await callTool("ai_team_interject", { run_id: runId, thread_id, content });
        if (input) input.value = "";
      });
    });

    document.querySelectorAll("[data-diff]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const rev = btn.getAttribute("data-diff");
        if (state.diffs[rev]) { delete state.diffs[rev]; renderRoom(); return; }
        const res = await callTool("ai_team_diff", { run_id: runId, revision_id: rev });
        if (res?.diff != null) { state.diffs[rev] = res.diff || "(\u7A7A Diff)"; renderRoom(); }
      });
    });
  }
`;

// ts/src/codex-plugin/mcp-app-settings.ts
var MCP_APP_SETTINGS_JS = `
  const PLATFORM_LABEL = {
    codex_cli: "Codex",
    deepseek_harness: "DSH",
    openai_compatible: "\u517C\u5BB9 API",
    mock: "\u6F14\u793A",
  };
  const EFFORT_ITEMS = [
    ["", "\u9ED8\u8BA4"],
    ["low", "\u4F4E"],
    ["medium", "\u4E2D"],
    ["high", "\u9AD8"],
    ["xhigh", "\u6781\u9AD8"],
    ["max", "Max"],
  ];

  function getDraft() {
    if (!state.draft && state.config) {
      state.draft = JSON.parse(JSON.stringify(state.config));
      state.draft.roles = state.draft.roles || { architect: 1, dev_per_module: 1, qa: 1, reviewer: 1, bugfix_mode: "module_owner", module_overrides: {} };
      state.draft.roles.module_overrides = state.draft.roles.module_overrides || {};
      state.draft.models = state.draft.models || { default_slot_id: "default-mock", role_overrides: {}, agent_overrides: {}, role_reasoning_effort: {} };
      state.draft.models.role_overrides = state.draft.models.role_overrides || {};
      state.draft.models.role_reasoning_effort = state.draft.models.role_reasoning_effort || {};
      state.draft.role_loadouts = state.draft.role_loadouts || {};
      state.draft.custom_roles = state.draft.custom_roles || [];
    }
    return state.draft;
  }

  function ensureLoadout(draft, key) {
    if (!draft.role_loadouts[key]) {
      draft.role_loadouts[key] = { mcp_servers: [], skills: [], enabled_plugins: [], disabled_plugins: [], required_tool_prefixes: [], custom_instructions: "" };
    }
    return draft.role_loadouts[key];
  }

  function renderModelPicker(pickerId, curVal, allowInherit) {
    const models = (state.models || []).filter((m) => m.runnable);
    const open = state.openModelMenu === pickerId;
    const q = (state.modelSearch || "").trim().toLowerCase();
    const curEntry = models.find((m) => m.slot_id === curVal);
    const label = !curVal && allowInherit ? "\u8DDF\u968F\u5168\u5C40\u9ED8\u8BA4\u6A21\u578B" : (curEntry?.model_name || curVal || "\u9009\u62E9\u6A21\u578B");
    const tag = !curVal && allowInherit ? "\u7EE7\u627F" : (PLATFORM_LABEL[curEntry?.platform] || "\u69FD\u4F4D");

    const groups = new Map();
    for (const m of models) {
      if (q && !(m.model_name + " " + m.slot_id + " " + m.provider_name).toLowerCase().includes(q)) continue;
      const g = PLATFORM_LABEL[m.platform] || m.platform;
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(m);
    }

    let menuHtml = "";
    if (open) {
      let opts = "";
      if (allowInherit && !q) {
        opts += '<button type="button" class="msel-opt ' + (!curVal ? "on" : "") + '" data-mpick="' + esc(pickerId) + '" data-mval="">' +
          '<span class="msel-opt-main"><span class="msel-opt-name">\u8DDF\u968F\u5168\u5C40\u9ED8\u8BA4\u6A21\u578B</span><span class="msel-opt-sub">inherit</span></span>' +
          (!curVal ? '<span>\u2713</span>' : '') + '</button>';
      }
      for (const [gName, items] of groups.entries()) {
        opts += '<div class="msel-grp">' + esc(gName) + '</div>';
        for (const m of items) {
          const on = m.slot_id === curVal;
          opts += '<button type="button" class="msel-opt ' + (on ? "on" : "") + '" data-mpick="' + esc(pickerId) + '" data-mval="' + esc(m.slot_id) + '">' +
            '<span class="msel-opt-main"><span class="msel-opt-name">' + esc(m.model_name) + '</span><span class="msel-opt-sub">' + esc(m.slot_id) + '</span></span>' +
            (on ? '<span>\u2713</span>' : '') + '</button>';
        }
      }
      if (!opts) opts = '<div class="muted" style="padding:10px;text-align:center">\u65E0\u5339\u914D\u6A21\u578B</div>';
      menuHtml = '<div class="msel-pop">' +
        (models.length > 5 ? '<input class="msel-search" data-msearch="1" placeholder="\u7B5B\u9009\u6A21\u578B..." value="' + esc(state.modelSearch || "") + '" />' : '') +
        opts + '</div>';
    }

    return '<div class="msel" data-msel-box="1">' +
      '<button type="button" class="msel-btn" data-mopen="' + esc(pickerId) + '">' +
      '<span class="msel-lbl">' + esc(label) + '</span>' +
      '<span class="msel-tag">' + esc(tag) + '</span>' +
      '<span class="muted" style="font-size:10px">' + (open ? "\u25B2" : "\u25BC") + '</span></button>' +
      menuHtml + '</div>';
  }

  function renderStepper(fieldKey, val, min, max) {
    return '<div class="stepper">' +
      '<button type="button" data-step="' + esc(fieldKey) + '" data-d="-1" data-min="' + min + '" data-max="' + max + '"' + (val <= min ? " disabled" : "") + '>\u2212</button>' +
      '<span class="val">' + esc(val) + '</span>' +
      '<button type="button" data-step="' + esc(fieldKey) + '" data-d="1" data-min="' + min + '" data-max="' + max + '"' + (val >= max ? " disabled" : "") + '>+</button></div>';
  }

  function renderEffortPills(roleKey, cur) {
    return '<div class="pills">' + EFFORT_ITEMS.map(([v, txt]) =>
      '<button type="button" class="pill ' + ((cur || "") === v ? "on" : "") + '" data-effort="' + esc(roleKey) + '" data-eval="' + esc(v) + '">' + esc(txt) + '</button>'
    ).join("") + '</div>';
  }

  function renderSwitch(swKey, checked, title, desc) {
    return '<div class="switch-row"><div class="switch-copy"><strong>' + esc(title) + '</strong>' +
      (desc ? '<small>' + esc(desc) + '</small>' : '') + '</div>' +
      '<button type="button" role="switch" aria-checked="' + (checked ? "true" : "false") + '" class="switch ' + (checked ? "on" : "") + '" data-sw="' + esc(swKey) + '"></button></div>';
  }

  function renderChipPicker(draft, loadoutKey, label) {
    const lo = ensureLoadout(draft, loadoutKey);
    const invPlugins = state.inventory?.plugins || [];
    const invMcps = state.inventory?.mcpServers || [];
    const invSkills = state.inventory?.skills || [];
    const activeCount = (lo.enabled_plugins?.length || 0) + (lo.mcp_servers?.length || 0) + (lo.skills?.length || 0);
    const open = Boolean(state.openPickers[loadoutKey]);

    const pluginChips = invPlugins.map((p) => {
      const on = (lo.enabled_plugins || []).includes(p.pluginId);
      return '<button type="button" class="chip ' + (on ? "on" : "") + '" data-chip="plugin" data-lk="' + esc(loadoutKey) + '" data-val="' + esc(p.pluginId) + '" title="' + esc(p.description || p.pluginId) + '"><span class="dot"></span>' + esc(p.displayName) + '</button>';
    }).join("") || '<span class="muted">\u6682\u672A\u68C0\u6D4B\u5230\u5176\u4ED6 Codex \u63D2\u4EF6</span>';

    const mcpChips = invMcps.map((m) => {
      const on = (lo.mcp_servers || []).includes(m.serverId);
      return '<button type="button" class="chip ' + (on ? "on" : "") + '" data-chip="mcp" data-lk="' + esc(loadoutKey) + '" data-val="' + esc(m.serverId) + '" title="' + esc(m.description || m.serverId) + '"><span class="dot"></span>' + esc(m.serverId) + '</button>';
    }).join("") || '<span class="muted">\u6682\u672A\u68C0\u6D4B\u5230\u5176\u4ED6 MCP</span>';

    const reqChips = (lo.mcp_servers || []).map((sid) => {
      const pref = "mcp__" + sid + "__";
      const on = (lo.required_tool_prefixes || []).includes(pref);
      return '<button type="button" class="chip dashed ' + (on ? "on" : "") + '" data-chip="req" data-lk="' + esc(loadoutKey) + '" data-val="' + esc(pref) + '">' + (on ? "\u2713 \u5FC5\u987B\u8C03\u7528 " : "+ \u5F3A\u5236\u8C03\u7528 ") + esc(sid) + '</button>';
    }).join("");

    const skillChips = invSkills.map((s) => {
      const on = (lo.skills || []).includes(s.path) || (lo.skills || []).includes(s.name);
      return '<button type="button" class="chip ' + (on ? "on" : "") + '" data-chip="skill" data-lk="' + esc(loadoutKey) + '" data-val="' + esc(s.path) + '" data-alt="' + esc(s.name) + '" title="' + esc(s.description || s.name) + '"><span class="dot"></span>' + esc(s.name) + '</button>';
    }).join("") || '<span class="muted">\u6682\u672A\u68C0\u6D4B\u5230\u6280\u80FD</span>';

    return '<div class="subbox">' +
      '<button type="button" class="ghost" data-toggle-picker="' + esc(loadoutKey) + '">' + (open ? "\u25BE " : "\u25B8 ") + esc(label) + '\u88C5\u5907\uFF08\u63D2\u4EF6 / MCP / Skills\uFF09' + (activeCount > 0 ? ' <span class="badge ok">\u5DF2\u9009 ' + activeCount + '</span>' : '') + '</button>' +
      (open
        ? '<div style="margin-top:10px;display:flex;flex-direction:column;gap:10px">' +
          '<div><div class="muted" style="margin-bottom:5px;font-weight:600">Codex \u63D2\u4EF6</div><div class="row">' + pluginChips + '</div></div>' +
          '<div><div class="muted" style="margin-bottom:5px;font-weight:600">MCP \u5DE5\u5177</div><div class="row">' + mcpChips + '</div>' + (reqChips ? '<div class="row" style="margin-top:5px">' + reqChips + '</div>' : '') + '</div>' +
          '<div><div class="muted" style="margin-bottom:5px;font-weight:600">Skills \u6280\u80FD</div><div class="row">' + skillChips + '</div></div>' +
          '<label class="field">\u8865\u5145\u8981\u6C42\uFF08\u53EF\u9009\uFF09<textarea data-lo-inst="' + esc(loadoutKey) + '" placeholder="\u8BE5\u89D2\u8272\u6216\u6A21\u5757\u91CD\u70B9\u9075\u5FAA\u7684\u89C4\u8303\u3001\u6280\u672F\u504F\u597D\u6216\u9A8C\u6536\u6807\u51C6">' + esc(lo.custom_instructions || "") + '</textarea></label>' +
          '</div>'
        : '') + '</div>';
  }

  function renderSettings() {
    const el = document.getElementById("panel-settings");
    if (!el) return;
    const d = getDraft();
    if (!d) {
      el.innerHTML = '<div class="card muted">\u6B63\u5728\u52A0\u8F7D\u56E2\u961F\u914D\u7F6E\u3001Codex \u6A21\u578B\u4E0E\u5BBF\u4E3B\u63D2\u4EF6...</div>';
      return;
    }

    const models = (state.models || []).filter((m) => m.runnable);
    const inv = state.inventory || { plugins: [], mcpServers: [], skills: [] };
    const modNames = [...new Set([
      ...Object.keys(d.roles.module_overrides || {}),
      ...Object.keys(d.role_loadouts || {}).filter((k) => k.startsWith("module:")).map((k) => k.slice(7)),
      ...(state.snapshot?.modules || []).map((m) => m.moduleId),
    ])].sort();
    const apiSlots = (state.globalCfg?.slots || []).filter((s) => s.kind === "openai_compatible");

    el.innerHTML =
      '<div class="card row between" style="padding:12px 16px">' +
      '<div class="row"><span class="badge info">\u6A21\u578B ' + models.length + '</span><span class="badge">\u63D2\u4EF6 ' + (inv.plugins?.length || 0) + '</span><span class="badge">MCP ' + (inv.mcpServers?.length || 0) + '</span><span class="badge">Skills ' + (inv.skills?.length || 0) + '</span></div>' +
      '<div class="row"><button type="button" id="btn-reload-cfg">\u5237\u65B0</button><button type="button" class="primary" id="btn-save-top">\u4FDD\u5B58\u914D\u7F6E</button></div></div>' +

      '<div class="card"><div class="card-head"><h3><span class="stage-tag">01</span> \u67B6\u6784\u8BBE\u8BA1</h3><span class="muted">\u5148\u68B3\u7406\u6A21\u5757\u4E0E\u63A5\u53E3\u8FB9\u754C</span></div>' +
      '<div class="grid3">' +
      '<label class="field">\u67B6\u6784\u5E08\u4EBA\u6570' + renderStepper("roles.architect", d.roles.architect, 1, 2) + '</label>' +
      '<label class="field">\u6A21\u578B' + renderModelPicker("role:architect", d.models.role_overrides.architect || "", true) + '</label>' +
      '<label class="field">\u5206\u6B67\u4E0A\u62A5\u8F6E\u6570' + renderStepper("policy.max_debate_rounds", d.policy.max_debate_rounds, 1, 10) + '</label>' +
      '</div><div style="margin-top:10px"><label class="field">Codex \u63A8\u7406\u5F3A\u5EA6' + renderEffortPills("architect", d.models.role_reasoning_effort.architect) + '</label></div>' +
      renderSwitch("policy.require_plan_approval", d.policy.require_plan_approval, "\u65B9\u6848\u5148\u786E\u8BA4\u518D\u5F00\u5DE5", "\u67B6\u6784\u5E08\u62C6\u5206\u6A21\u5757\u540E\u5148\u4EA4\u7ED9\u4F60\u5BA1\u6279\u6216\u6253\u56DE\u91CD\u753B") +
      renderChipPicker(d, "architect", "\u67B6\u6784\u5E08") + '</div>' +

      '<div class="card"><div class="card-head"><h3><span class="stage-tag">02</span> \u5E76\u884C\u5F00\u53D1</h3><span class="muted">\u72EC\u7ACB Git Worktree + \u4E8B\u524D/\u4E8B\u540E\u53CC\u91CD\u9632\u8D8A\u754C</span></div>' +
      '<div class="grid3">' +
      '<label class="field">\u6BCF\u6A21\u5757\u5F00\u53D1\u4EBA\u6570' + renderStepper("roles.dev_per_module", d.roles.dev_per_module, 1, 3) + '</label>' +
      '<label class="field">\u6700\u5927\u5E76\u884C\u6210\u5458' + renderStepper("policy.max_concurrent_agents", d.policy.max_concurrent_agents, 1, 8) + '</label>' +
      '<label class="field">\u5F00\u53D1\u6A21\u578B' + renderModelPicker("role:dev", d.models.role_overrides.dev || "", true) + '</label>' +
      '</div><div style="margin-top:10px"><label class="field">Codex \u63A8\u7406\u5F3A\u5EA6' + renderEffortPills("dev", d.models.role_reasoning_effort.dev) + '</label></div>' +
      renderSwitch("policy.hide_tests_from_devs", d.policy.hide_tests_from_devs, "\u5F00\u53D1\u65F6\u9690\u85CF\u6D4B\u8BD5\u76EE\u5F55", "\u9632\u6B62\u9762\u5411\u6D4B\u8BD5\u4F5C\u5F0A\uFF0C\u7531\u72EC\u7ACB\u9690\u85CF\u6C99\u7BB1\u7EDF\u4E00\u8DD1\u901A\u9A8C\u6536") +
      renderChipPicker(d, "dev", "\u901A\u7528\u5F00\u53D1") + '</div>' +

      '<div class="card"><div class="card-head"><h3><span class="stage-tag">03</span> \u6309\u6A21\u5757\u7CBE\u7EC6\u5206\u914D</h3><span class="muted">\u4E3A\u7279\u5B9A\u6A21\u5757\u8986\u76D6\u4EBA\u6570\u4E0E\u4E13\u5C5E\u63D2\u4EF6 / MCP / Skills</span></div>' +
      modNames.map((mod) => {
        const cnt = d.roles.module_overrides[mod] ?? d.roles.dev_per_module;
        return '<div class="brief-item"><div class="row between">' +
          '<div class="row"><strong class="mono">' + esc(mod) + '</strong>' + renderStepper("mod:" + mod, cnt, 1, 3) + '</div>' +
          '<button type="button" class="ghost" data-del-mod="' + esc(mod) + '">\u79FB\u9664</button></div>' +
          renderChipPicker(d, "module:" + mod, "\u6A21\u5757 " + mod) + '</div>';
      }).join("") +
      '<div class="row" style="margin-top:8px"><input id="new-mod-id" placeholder="\u6DFB\u52A0\u6A21\u5757\u540D\uFF08\u5982 auth\u3001frontend\u3001billing\uFF09" style="flex:1;min-width:200px" />' +
      '<button type="button" id="btn-add-mod">+ \u6DFB\u52A0\u6A21\u5757\u8986\u76D6</button></div></div>' +

      '<div class="card"><div class="card-head"><h3><span class="stage-tag">04</span> \u6D4B\u8BD5\u9A8C\u6536\u4E0E\u4FEE\u590D</h3><span class="muted">\u5408\u5165\u540E\u81EA\u52A8\u5524\u9192\u72EC\u7ACB QA</span></div>' +
      '<div class="grid3">' +
      '<label class="field">QA \u4EBA\u6570' + renderStepper("roles.qa", d.roles.qa, 0, 3) + '</label>' +
      '<label class="field">QA \u6A21\u578B' + renderModelPicker("role:qa", d.models.role_overrides.qa || "", true) + '</label>' +
      '<label class="field">\u4FEE\u590D\u91CD\u8BD5\u4E0A\u9650' + renderStepper("policy.max_fix_retries", d.policy.max_fix_retries, 1, 10) + '</label>' +
      '</div><div class="grid2" style="margin-top:10px">' +
      '<label class="field">Codex \u63A8\u7406\u5F3A\u5EA6' + renderEffortPills("qa", d.models.role_reasoning_effort.qa) + '</label>' +
      '<label class="field">\u7F3A\u9677\u4FEE\u590D\u65B9\u5F0F<div class="pills">' +
      '<button type="button" class="pill ' + (d.roles.bugfix_mode === "module_owner" ? "on" : "") + '" data-bugfix="module_owner">\u6A21\u5757\u5F00\u53D1\u8005\u4FEE\u590D</button>' +
      '<button type="button" class="pill ' + (d.roles.bugfix_mode === "leased_specialist" ? "on" : "") + '" data-bugfix="leased_specialist">\u4E13\u9879\u4FEE\u590D\u4EBA\u5458</button></div></label>' +
      '</div>' + renderChipPicker(d, "qa", "\u6D4B\u8BD5 QA") + '</div>' +

      '<div class="card"><div class="card-head"><h3><span class="stage-tag">05</span> \u4EE3\u7801\u5BA1\u67E5\u4E0E\u4EA4\u4ED8</h3><span class="muted">\u4FDD\u62A4 main \u5206\u652F\uFF0C\u4EBA\u7C7B\u663E\u5F0F\u62CD\u677F\u4EA4\u4ED8</span></div>' +
      '<div class="grid2">' +
      '<label class="field">\u5BA1\u67E5\u4EBA\u6570' + renderStepper("roles.reviewer", d.roles.reviewer, 0, 3) + '</label>' +
      '<label class="field">\u5BA1\u67E5\u6A21\u578B' + renderModelPicker("role:reviewer", d.models.role_overrides.reviewer || "", true) + '</label>' +
      '</div><div style="margin-top:10px"><label class="field">Codex \u63A8\u7406\u5F3A\u5EA6' + renderEffortPills("reviewer", d.models.role_reasoning_effort.reviewer) + '</label></div>' +
      renderSwitch("policy.require_delivery_approval", d.policy.require_delivery_approval, "\u5408\u5E76\u4E3B\u5206\u652F\u524D\u5FC5\u987B\u7ECF\u6211\u786E\u8BA4", "\u9A8C\u6536\u901A\u8FC7\u4EC5\u505C\u7559\u5728 team/integration\uFF0C\u7B49\u4F60\u5BA1\u9605 Diff \u540E\u4EA4\u4ED8") +
      renderChipPicker(d, "reviewer", "\u4EE3\u7801\u5BA1\u67E5") + '</div>' +

      '<div class="card"><div class="card-head"><h3><span class="stage-tag">06</span> \u5168\u5C40\u9ED8\u8BA4\u3001\u9694\u79BB\u7B56\u7565\u4E0E\u6269\u5C55</h3></div>' +
      '<div class="grid3">' +
      '<label class="field">\u5168\u5C40\u9ED8\u8BA4\u6A21\u578B' + renderModelPicker("default", d.models.default_slot_id, false) + '</label>' +
      '<label class="field">\u5355\u6B21\u9884\u7B97\u4E0A\u9650 ($)<input id="p-budget" type="number" min="1" max="500" value="' + esc(d.policy.budget_limit_usd) + '" /></label>' +
      '<label class="field">\u76EE\u5F55\u9694\u79BB\u7B56\u7565<div class="pills">' +
      '<button type="button" class="pill ' + (d.policy.isolation_mode === "write_guard" ? "on" : "") + '" data-iso="write_guard">write_guard</button>' +
      '<button type="button" class="pill ' + (d.policy.isolation_mode === "strict_sparse" ? "on" : "") + '" data-iso="strict_sparse">strict_sparse</button></div></label>' +
      '</div>' +
      '<details class="fold" style="margin-top:12px"' + (state.advOpen ? " open" : "") + '><summary id="sum-adv">\u9AD8\u7EA7\u6269\u5C55\uFF1A\u81EA\u5B9A\u4E49\u89D2\u8272 (' + d.custom_roles.length + ') \u4E0E\u5916\u90E8\u517C\u5BB9 API \u69FD\u4F4D (' + apiSlots.length + ')</summary>' +
      '<div style="margin-top:10px;display:flex;flex-direction:column;gap:12px">' +
      '<div>' + d.custom_roles.map((r, i) => '<div class="brief-item row between"><span><strong>' + esc(r.title) + '</strong> <span class="badge">' + esc(r.role_id) + ' \xB7 ' + esc(r.stage) + ' \xD7' + esc(r.count) + '</span></span><button type="button" class="ghost" data-del-role="' + i + '">\u5220\u9664</button></div>').join("") +
      '<div class="grid3"><input id="cr-id" placeholder="role_id (\u5982 sec_audit)" /><input id="cr-title" placeholder="\u89D2\u8272\u540D\u79F0" /><input id="cr-resp" placeholder="\u6838\u5FC3\u804C\u8D23\u8BF4\u660E" /></div>' +
      '<div class="row" style="margin-top:6px"><button type="button" id="btn-add-role">+ \u6DFB\u52A0\u81EA\u5B9A\u4E49\u89D2\u8272</button></div></div>' +
      '<div class="subbox">' + apiSlots.map((s, i) => '<div class="brief-item row between"><span><strong class="mono">' + esc(s.slot_id) + '</strong> <span class="muted">' + esc(s.model) + ' (' + esc(s.api_key_ref) + ')</span></span><button type="button" class="ghost" data-del-api="' + i + '">\u5220\u9664</button></div>').join("") +
      '<div class="grid2"><input id="api-id" placeholder="\u69FD\u4F4D ID (\u5982 deepseek-api)" /><input id="api-url" placeholder="https://api.deepseek.com/v1" />' +
      '<input id="api-model" placeholder="\u6A21\u578B\u540D" /><input id="api-key" placeholder="env:DEEPSEEK_API_KEY" /></div>' +
      '<div class="row" style="margin-top:6px"><button type="button" id="btn-add-api">+ \u6DFB\u52A0\u5916\u90E8\u517C\u5BB9 API</button></div></div>' +
      '</div></details></div>' +

      '<div class="row" style="justify-content:flex-end"><button type="button" class="primary" id="btn-save-cfg">\u4FDD\u5B58\u5168\u90E8\u914D\u7F6E</button></div>';

    bindSettingsEvents(d, apiSlots);
  }

  function syncDraftText(d) {
    const b = Number(document.getElementById("p-budget")?.value);
    if (Number.isFinite(b) && b >= 1) d.policy.budget_limit_usd = b;
    document.querySelectorAll("[data-lo-inst]").forEach((ta) => {
      const lk = ta.getAttribute("data-lo-inst");
      if (lk) ensureLoadout(d, lk).custom_instructions = ta.value || "";
    });
  }

  function bindSettingsEvents(d, apiSlots) {
    document.querySelectorAll("[data-mopen]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        syncDraftText(d);
        const id = btn.getAttribute("data-mopen");
        state.openModelMenu = state.openModelMenu === id ? null : id;
        state.modelSearch = "";
        renderSettings();
      });
    });
    document.querySelector("[data-msearch]")?.addEventListener("input", (e) => {
      state.modelSearch = e.target.value || "";
      renderSettings();
      const inp = document.querySelector("[data-msearch]");
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    document.querySelectorAll("[data-mpick]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const pid = btn.getAttribute("data-mpick");
        const val = btn.getAttribute("data-mval") || "";
        if (pid === "default") d.models.default_slot_id = val;
        else if (pid?.startsWith("role:")) {
          const rk = pid.slice(5);
          if (val) d.models.role_overrides[rk] = val;
          else delete d.models.role_overrides[rk];
        }
        state.openModelMenu = null;
        renderSettings();
      });
    });
    document.querySelectorAll("[data-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        syncDraftText(d);
        const key = btn.getAttribute("data-step");
        const delta = Number(btn.getAttribute("data-d"));
        const min = Number(btn.getAttribute("data-min"));
        const max = Number(btn.getAttribute("data-max"));
        if (key?.startsWith("roles.")) {
          const f = key.slice(6);
          d.roles[f] = Math.max(min, Math.min(max, Number(d.roles[f] ?? min) + delta));
        } else if (key?.startsWith("policy.")) {
          const f = key.slice(7);
          d.policy[f] = Math.max(min, Math.min(max, Number(d.policy[f] ?? min) + delta));
        } else if (key?.startsWith("mod:")) {
          const m = key.slice(4);
          d.roles.module_overrides[m] = Math.max(min, Math.min(max, Number(d.roles.module_overrides[m] ?? d.roles.dev_per_module) + delta));
        }
        renderSettings();
      });
    });
    document.querySelectorAll("[data-effort]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rk = btn.getAttribute("data-effort");
        const ev = btn.getAttribute("data-eval") || "";
        if (ev) d.models.role_reasoning_effort[rk] = ev;
        else delete d.models.role_reasoning_effort[rk];
        renderSettings();
      });
    });
    document.querySelectorAll("[data-sw]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.getAttribute("data-sw");
        if (k?.startsWith("policy.")) {
          const f = k.slice(7);
          d.policy[f] = !d.policy[f];
          renderSettings();
        }
      });
    });
    document.querySelectorAll("[data-bugfix]").forEach((b) => {
      b.addEventListener("click", () => { d.roles.bugfix_mode = b.getAttribute("data-bugfix"); renderSettings(); });
    });
    document.querySelectorAll("[data-iso]").forEach((b) => {
      b.addEventListener("click", () => { d.policy.isolation_mode = b.getAttribute("data-iso"); renderSettings(); });
    });
    document.querySelectorAll("[data-toggle-picker]").forEach((btn) => {
      btn.addEventListener("click", () => {
        syncDraftText(d);
        const lk = btn.getAttribute("data-toggle-picker");
        state.openPickers[lk] = !state.openPickers[lk];
        renderSettings();
      });
    });
    document.querySelectorAll("[data-chip]").forEach((btn) => {
      btn.addEventListener("click", () => {
        syncDraftText(d);
        const kind = btn.getAttribute("data-chip");
        const lk = btn.getAttribute("data-lk");
        const val = btn.getAttribute("data-val");
        const alt = btn.getAttribute("data-alt");
        const lo = ensureLoadout(d, lk);
        const field = kind === "plugin" ? "enabled_plugins" : kind === "mcp" ? "mcp_servers" : kind === "req" ? "required_tool_prefixes" : "skills";
        const arr = [...(lo[field] || [])];
        const has = arr.includes(val) || (alt && arr.includes(alt));
        lo[field] = has ? arr.filter((x) => x !== val && x !== alt) : [...arr, val];
        renderSettings();
      });
    });
    document.getElementById("sum-adv")?.addEventListener("click", () => { state.advOpen = !state.advOpen; });
    document.getElementById("btn-add-mod")?.addEventListener("click", () => {
      syncDraftText(d);
      const mod = document.getElementById("new-mod-id")?.value?.trim();
      if (!mod) return setToast("\u8BF7\u5148\u8F93\u5165\u6A21\u5757\u540D");
      d.roles.module_overrides[mod] = d.roles.dev_per_module || 1;
      ensureLoadout(d, "module:" + mod);
      state.openPickers["module:" + mod] = true;
      renderSettings();
    });
    document.querySelectorAll("[data-del-mod]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mod = btn.getAttribute("data-del-mod");
        delete d.roles.module_overrides[mod];
        delete d.role_loadouts["module:" + mod];
        renderSettings();
      });
    });
    document.getElementById("btn-add-role")?.addEventListener("click", () => {
      syncDraftText(d);
      const role_id = document.getElementById("cr-id")?.value?.trim();
      const title = document.getElementById("cr-title")?.value?.trim();
      const responsibility = document.getElementById("cr-resp")?.value?.trim();
      if (!role_id || !title || !responsibility) return setToast("\u8BF7\u586B\u5168\u81EA\u5B9A\u4E49\u89D2\u8272\u4FE1\u606F");
      d.custom_roles.push({ role_id, title, stage: "review", count: 1, responsibility, write_scope: [], loadout: {} });
      state.advOpen = true;
      renderSettings();
    });
    document.querySelectorAll("[data-del-role]").forEach((b) => {
      b.addEventListener("click", () => {
        const idx = Number(b.getAttribute("data-del-role"));
        d.custom_roles = d.custom_roles.filter((_, i) => i !== idx);
        renderSettings();
      });
    });
    document.getElementById("btn-add-api")?.addEventListener("click", async () => {
      const slot_id = document.getElementById("api-id")?.value?.trim();
      const base_url = document.getElementById("api-url")?.value?.trim();
      const model = document.getElementById("api-model")?.value?.trim();
      const api_key_ref = document.getElementById("api-key")?.value?.trim();
      if (!slot_id || !base_url || !model || !api_key_ref) return setToast("\u8BF7\u586B\u5168 API \u69FD\u4F4D\uFF08\u5BC6\u94A5\u987B\u4E3A env:VAR_NAME\uFF09");
      state.advOpen = true;
      await callTool("ai_team_configure", { scope: "global", custom_api_slots: [...apiSlots, { slot_id, base_url, model, api_key_ref }] });
      await callTool("ai_team_list_models", {});
    });
    document.querySelectorAll("[data-del-api]").forEach((b) => {
      b.addEventListener("click", async () => {
        const idx = Number(b.getAttribute("data-del-api"));
        await callTool("ai_team_configure", { scope: "global", custom_api_slots: apiSlots.filter((_, i) => i !== idx) });
        await callTool("ai_team_list_models", {});
      });
    });
    const saveAll = async () => {
      syncDraftText(d);
      const res = await callTool("ai_team_configure", {
        scope: "global",
        roles: d.roles,
        models: d.models,
        policy: d.policy,
        role_loadouts: d.role_loadouts,
        custom_roles: d.custom_roles,
      });
      if (res?.ok) { state.draft = null; setToast("\u5DF2\u4FDD\u5B58\u914D\u7F6E"); }
    };
    document.getElementById("btn-save-cfg")?.addEventListener("click", saveAll);
    document.getElementById("btn-save-top")?.addEventListener("click", saveAll);
    document.getElementById("btn-reload-cfg")?.addEventListener("click", async () => {
      state.draft = null;
      await Promise.all([callTool("ai_team_list_models", {}), callTool("ai_team_get_config", {}), callTool("ai_team_inventory", {})]);
    });
  }
`;

// ts/src/codex-plugin/mcp-app-script.ts
var MCP_APP_CLIENT_JS = `
(() => {
  const pending = new Map();
  let nextId = 1;
  const urlTab = new URLSearchParams(window.location.search).get("tab");
  const isEmbeddedFrame = window.parent !== window;
  let useHttpBridge = !isEmbeddedFrame;
  let state = {
    tab: urlTab === "room" || urlTab === "inv" ? urlTab : "settings",
    snapshot: null,
    models: [],
    config: null,
    globalCfg: null,
    draft: null,
    openPickers: {},
    openModelMenu: null,
    modelSearch: "",
    advOpen: false,
    inventory: null,
    diffs: {},
  };

  document.addEventListener("click", (ev) => {
    if (state.openModelMenu && !ev.target?.closest?.("[data-msel-box]")) {
      state.openModelMenu = null;
      if (state.tab === "settings") renderSettings();
    }
  });

  function rpcRequest(method, params) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      window.parent.postMessage({ jsonrpc: "2.0", id, method, params: params || {} }, "*");
      setTimeout(() => {
        if (pending.has(id)) {
          pending.delete(id);
          reject(new Error("Host RPC timeout: " + method));
        }
      }, 6000);
    });
  }

  function rpcNotify(method, params) {
    if (!useHttpBridge) {
      window.parent.postMessage({ jsonrpc: "2.0", method, params: params || {} }, "*");
    }
  }

  window.addEventListener("message", (ev) => {
    const msg = ev.data;
    if (!msg || typeof msg !== "object") return;
    if (msg.id != null && pending.has(msg.id)) {
      const h = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) h.reject(new Error(msg.error.message || "RPC error"));
      else h.resolve(msg.result);
      return;
    }
    if (msg.method === "ui/notifications/tool-result" && msg.params?.structuredContent) {
      applyStructured(msg.params.structuredContent);
    }
  });

  async function callTool(name, args) {
    setToast("\u540C\u6B65\u4E2D...");
    try {
      let res;
      if (useHttpBridge) {
        const resp = await fetch("/api/tool", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, arguments: args || {} }),
        });
        res = await resp.json();
      } else {
        try {
          res = await rpcRequest("tools/call", { name, arguments: args || {} });
        } catch {
          useHttpBridge = true;
          const resp = await fetch("/api/tool", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, arguments: args || {} }),
          });
          res = await resp.json();
        }
      }
      const sc = res?.structuredContent;
      if (sc) applyStructured(sc);
      if (res?.isError) setToast("\u9519\u8BEF: " + (sc?.error || "\u8C03\u7528\u5931\u8D25"));
      else setToast("\u5DF2\u66F4\u65B0");
      return sc || res;
    } catch (err) {
      setToast("\u9519\u8BEF: " + (err?.message || String(err)));
      return null;
    }
  }

  function applyStructured(sc) {
    if (sc.snapshot !== undefined) state.snapshot = sc.snapshot;
    if (Array.isArray(sc.entries)) state.models = sc.entries;
    if (sc.effective_profile) {
      state.config = sc.effective_profile;
      state.draft = null;
    }
    if (sc.global) state.globalCfg = sc.global;
    if (Array.isArray(sc.skills) || Array.isArray(sc.mcpServers) || Array.isArray(sc.plugins)) {
      state.inventory = sc;
    }
    render();
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }
  function setToast(txt) {
    const el = document.getElementById("toast");
    if (el) el.textContent = txt;
  }

${MCP_APP_ROOM_JS}
${MCP_APP_SETTINGS_JS}

  function renderInventory() {
    const el = document.getElementById("panel-inv");
    if (!el) return;
    const inv = state.inventory;
    if (!inv) {
      el.innerHTML = '<div class="card muted">\u6B63\u5728\u53D1\u73B0\u5BBF\u4E3B\u63D2\u4EF6\u3001Skills \u4E0E MCP \u5DE5\u5177...</div>';
      return;
    }
    el.innerHTML =
      '<div class="card"><h3>\u5DF2\u53D1\u73B0 Codex \u63D2\u4EF6 (' + (inv.plugins?.length || 0) + ')</h3>' +
      (inv.plugins || []).map((p) => '<div class="msg"><strong>' + esc(p.displayName) + '</strong> <span class="badge">' + esc(p.pluginId) + '</span><div class="muted">' + esc(p.description) + '</div></div>').join("") +
      '</div><div class="card"><h3>\u5DF2\u53D1\u73B0 Skills (' + (inv.skills?.length || 0) + ')</h3>' +
      (inv.skills || []).map((s) => '<div class="msg"><strong>' + esc(s.name) + '</strong> <span class="badge">' + esc(s.source) + '</span><div class="muted">' + esc(s.description) + '</div></div>').join("") +
      '</div><div class="card"><h3>\u5DF2\u53D1\u73B0 MCP \u670D\u52A1 (' + (inv.mcpServers?.length || 0) + ')</h3>' +
      (inv.mcpServers || []).map((m) => '<div class="msg"><strong>' + esc(m.serverId) + '</strong> <span class="badge">' + esc(m.source) + '</span> <span class="muted">' + esc(m.transport) + '</span></div>').join("") +
      '</div>';
  }

  function render() {
    for (const t of ["settings", "room", "inv"]) {
      document.getElementById("panel-" + t)?.classList.toggle("hidden", state.tab !== t);
      document.querySelector('[data-tab="' + t + '"]')?.classList.toggle("active", state.tab === t);
    }
    if (state.tab === "room") renderRoom();
    if (state.tab === "settings") renderSettings();
    if (state.tab === "inv") renderInventory();
  }

  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      state.tab = btn.getAttribute("data-tab") || "settings";
      render();
      if (state.tab === "settings") {
        await Promise.all([callTool("ai_team_list_models", {}), callTool("ai_team_get_config", {}), callTool("ai_team_inventory", {})]);
      } else if (state.tab === "inv") {
        await callTool("ai_team_inventory", {});
      } else {
        await callTool("ai_team_status", {});
      }
    });
  });

  (async () => {
    if (!useHttpBridge) {
      try {
        await rpcRequest("ui/initialize", {
          appInfo: { name: "harness-team-room", version: "2.0.0" },
          appCapabilities: {},
          protocolVersion: "2026-01-26",
        });
        rpcNotify("ui/notifications/initialized", {});
      } catch {
        useHttpBridge = true;
      }
    }
    await Promise.all([
      callTool("ai_team_list_models", {}),
      callTool("ai_team_get_config", {}),
      callTool("ai_team_inventory", {}),
      callTool("ai_team_status", {}),
    ]);
    setInterval(() => {
      const st = state.snapshot?.run?.status;
      if (state.tab === "room" && st && st !== "delivered" && st !== "stopped" && st !== "failed") {
        void callTool("ai_team_status", { run_id: state.snapshot.run.runId });
      }
    }, 3000);
  })();
})();
`;

// ts/src/codex-plugin/mcp-app-styles.ts
var MCP_APP_CSS = `
:root {
  color-scheme: light dark;
  --bg: #f6f7f9;
  --surface: #ffffff;
  --surface-2: #f1f3f6;
  --border: rgba(15, 23, 42, 0.09);
  --border-strong: rgba(15, 23, 42, 0.16);
  --text: #0f172a;
  --muted: #64748b;
  --accent: #0d9488;
  --accent-soft: rgba(13, 148, 136, 0.11);
  --accent-fg: #ffffff;
  --warn: #b45309;
  --warn-bg: rgba(245, 158, 11, 0.14);
  --danger: #dc2626;
  --danger-bg: rgba(239, 68, 68, 0.12);
  --ok: #15803d;
  --ok-bg: rgba(34, 197, 94, 0.13);
  --info: #2563eb;
  --info-bg: rgba(37, 99, 235, 0.11);
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.04);
  --shadow-md: 0 12px 32px rgba(15, 23, 42, 0.12), 0 2px 6px rgba(15, 23, 42, 0.05);
  --mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0c0e13;
    --surface: #141821;
    --surface-2: #1b212d;
    --border: rgba(255, 255, 255, 0.08);
    --border-strong: rgba(255, 255, 255, 0.16);
    --text: #f1f5f9;
    --muted: #94a3b8;
    --accent: #14b8a6;
    --accent-soft: rgba(20, 184, 166, 0.16);
    --accent-fg: #041f1c;
    --warn: #fbbf24;
    --warn-bg: rgba(245, 158, 11, 0.16);
    --danger: #f87171;
    --danger-bg: rgba(239, 68, 68, 0.16);
    --ok: #4ade80;
    --ok-bg: rgba(34, 197, 94, 0.16);
    --info: #60a5fa;
    --info-bg: rgba(59, 130, 246, 0.16);
    --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.25);
    --shadow-md: 0 16px 40px rgba(0, 0, 0, 0.45);
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: "Segoe UI Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  font-size: 13.5px;
  line-height: 1.5;
  background: var(--bg);
  color: var(--text);
  -webkit-font-smoothing: antialiased;
}
.shell { max-width: 920px; margin: 0 auto; padding: 14px 20px 36px; }
.topbar {
  position: sticky; top: 0; z-index: 30;
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
  padding: 12px 0 14px; margin-bottom: 14px;
  background: color-mix(in srgb, var(--bg) 86%, transparent);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border);
}
.brand { display: flex; align-items: center; gap: 10px; }
.brand-dot {
  width: 28px; height: 28px; border-radius: 8px;
  background: linear-gradient(135deg, #0d9488, #2563eb);
  display: grid; place-items: center; color: #fff; font-weight: 700; font-size: 13px;
}
.title { font-weight: 700; font-size: 15px; letter-spacing: -0.01em; }
.subtitle { font-size: 12px; color: var(--muted); }
.seg-tabs {
  display: inline-flex; padding: 3px; border-radius: 10px;
  background: var(--surface-2); border: 1px solid var(--border); gap: 2px;
}
.tab {
  border: none; background: transparent; color: var(--muted);
  padding: 6px 13px; border-radius: 7px; cursor: pointer; font-size: 12.5px; font-weight: 600;
  transition: background 0.15s ease, color 0.15s ease;
}
.tab.active { background: var(--surface); color: var(--text); box-shadow: var(--shadow-sm); }
.card {
  background: var(--surface); border: 1px solid var(--border);
  border-radius: 14px; padding: 16px 18px; margin-bottom: 14px; box-shadow: var(--shadow-sm);
}
.card-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
.card h3 { margin: 0; font-size: 14px; font-weight: 650; display: flex; align-items: center; gap: 8px; }
.stage-tag {
  font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 6px;
  background: var(--accent-soft); color: var(--accent); letter-spacing: 0.02em;
}
.row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.between { justify-content: space-between; }
.grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
.grid3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
label.field { display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 500; color: var(--muted); }
input[type="text"], input[type="number"], input:not([type]), textarea {
  width: 100%; padding: 8px 10px; border-radius: 9px;
  border: 1px solid var(--border-strong); background: var(--bg); color: var(--text);
  font: inherit; font-size: 13px; transition: border-color 0.14s ease, box-shadow 0.14s ease;
}
input:focus, textarea:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
textarea { min-height: 58px; resize: vertical; }
button {
  padding: 7px 13px; border-radius: 9px; border: 1px solid var(--border-strong);
  background: var(--surface); color: var(--text); font: inherit; font-size: 12.5px; font-weight: 600;
  cursor: pointer; transition: background 0.14s ease, border-color 0.14s ease, transform 0.06s ease;
}
button:hover:not(:disabled) { background: var(--surface-2); }
button:active:not(:disabled) { transform: scale(0.99); }
button.primary { background: var(--accent); color: var(--accent-fg); border-color: transparent; }
button.primary:hover:not(:disabled) { filter: brightness(1.06); background: var(--accent); }
button.danger { background: var(--danger-bg); color: var(--danger); border-color: transparent; }
button.ghost { background: transparent; border-color: transparent; color: var(--muted); padding: 5px 9px; }
button.ghost:hover { background: var(--surface-2); color: var(--text); }
button:disabled { opacity: 0.45; cursor: not-allowed; }
.stepper {
  display: inline-flex; align-items: center; border: 1px solid var(--border-strong);
  border-radius: 9px; background: var(--bg); overflow: hidden; height: 35px;
}
.stepper button {
  border: none; border-radius: 0; background: transparent; width: 32px; height: 100%;
  padding: 0; font-size: 15px; color: var(--muted);
}
.stepper button:hover { background: var(--surface-2); color: var(--text); }
.stepper .val { min-width: 34px; text-align: center; font-weight: 700; font-size: 13px; color: var(--text); }
.pills { display: inline-flex; flex-wrap: wrap; gap: 4px; background: var(--surface-2); padding: 3px; border-radius: 9px; }
.pill {
  border: none; background: transparent; color: var(--muted);
  padding: 4px 9px; border-radius: 6px; font-size: 12px; font-weight: 600;
}
.pill.on { background: var(--surface); color: var(--accent); box-shadow: var(--shadow-sm); }
.msel { position: relative; width: 100%; }
.msel-btn {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 7px 10px; border-radius: 9px; border: 1px solid var(--border-strong);
  background: var(--bg); color: var(--text); text-align: left; font-weight: 500; min-height: 35px;
}
.msel-btn:hover { border-color: var(--accent); background: var(--bg); }
.msel-lbl { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; font-size: 12.5px; }
.msel-tag {
  font-size: 10.5px; font-weight: 700; padding: 1px 6px; border-radius: 5px;
  background: var(--surface-2); color: var(--muted); flex-shrink: 0;
}
.msel-pop {
  position: absolute; left: 0; right: 0; top: calc(100% + 5px); z-index: 60;
  background: var(--surface); border: 1px solid var(--border-strong); border-radius: 12px;
  box-shadow: var(--shadow-md); padding: 6px; max-height: 290px; overflow-y: auto;
}
.msel-search { margin-bottom: 6px; padding: 6px 9px !important; font-size: 12px !important; }
.msel-grp {
  font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;
  color: var(--muted); padding: 6px 8px 3px;
}
.msel-opt {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  border: none; border-radius: 8px; padding: 7px 9px; background: transparent; text-align: left;
}
.msel-opt:hover { background: var(--surface-2); }
.msel-opt.on { background: var(--accent-soft); color: var(--accent); }
.msel-opt-main { display: flex; flex-direction: column; min-width: 0; }
.msel-opt-name { font-size: 12.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.msel-opt-sub { font-size: 11px; color: var(--muted); font-family: var(--mono); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.switch-row {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 9px 11px; margin-top: 10px; border-radius: 10px; background: var(--bg); border: 1px solid var(--border);
}
.switch-copy { font-size: 12.5px; color: var(--text); }
.switch-copy small { display: block; color: var(--muted); font-size: 11.5px; }
.switch {
  position: relative; width: 38px; height: 22px; flex-shrink: 0;
  border-radius: 999px; border: none; padding: 0; background: var(--border-strong);
}
.switch::after {
  content: ""; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px;
  border-radius: 50%; background: #fff; transition: transform 0.16s ease; box-shadow: 0 1px 2px rgba(0,0,0,0.2);
}
.switch.on { background: var(--accent); }
.switch.on::after { transform: translateX(16px); }
.chip {
  display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px;
  border-radius: 999px; border: 1px solid var(--border-strong); background: var(--bg);
  color: var(--text); font-size: 12px; font-weight: 500;
}
.chip.on { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.chip .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--muted); }
.chip.on .dot { background: var(--accent); }
.chip.dashed { border-style: dashed; font-size: 11px; padding: 3px 9px; }
.subbox { border-top: 1px solid var(--border); margin-top: 12px; padding-top: 10px; }
.badge {
  display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 999px;
  font-size: 11px; font-weight: 650; background: var(--surface-2); color: var(--muted);
}
.badge.ok { background: var(--ok-bg); color: var(--ok); }
.badge.warn { background: var(--warn-bg); color: var(--warn); }
.badge.danger { background: var(--danger-bg); color: var(--danger); }
.badge.info { background: var(--info-bg); color: var(--info); }
.mono { font-family: var(--mono); font-size: 12px; }
.muted { color: var(--muted); font-size: 12px; }
.hidden { display: none !important; }
.toast { font-size: 12px; font-weight: 600; color: var(--accent); }
.stages-bar { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
.stage-step {
  padding: 9px 11px; border-radius: 10px; border: 1px solid var(--border);
  background: var(--surface); font-size: 12px; font-weight: 600; color: var(--muted);
  display: flex; align-items: center; gap: 7px;
}
.stage-step.done { border-color: color-mix(in srgb, var(--ok) 35%, transparent); color: var(--ok); background: var(--ok-bg); }
.stage-step.active { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
.brief-item {
  padding: 10px 12px; border-radius: 10px; background: var(--bg);
  border: 1px solid var(--border); margin-bottom: 8px;
}
.brief-item.key { border-left: 3px solid var(--accent); background: color-mix(in srgb, var(--accent-soft) 45%, var(--bg)); }
.brief-item.warn { border-left: 3px solid var(--warn); background: color-mix(in srgb, var(--warn-bg) 50%, var(--bg)); }
.brief-meta { display: flex; align-items: center; gap: 7px; margin-bottom: 4px; font-size: 12px; }
.avatar {
  width: 22px; height: 22px; border-radius: 6px; background: var(--surface-2);
  display: inline-grid; place-items: center; font-size: 11px; font-weight: 700; color: var(--text);
}
.diff {
  margin-top: 8px; padding: 10px; border-radius: 9px; background: var(--bg);
  border: 1px solid var(--border); font-family: var(--mono); font-size: 11.5px;
  white-space: pre-wrap; max-height: 280px; overflow: auto;
}
details.fold summary { cursor: pointer; font-size: 12px; color: var(--muted); user-select: none; padding: 4px 0; }
`;

// ts/src/codex-plugin/mcp-app-ui.ts
function renderCodexLiveRoomHtml() {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AI Team \u56E2\u961F\u914D\u7F6E\u4E0E\u534F\u4F5C\u5BA4</title>
  <style>${MCP_APP_CSS}</style>
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <div class="brand-dot">AT</div>
        <div>
          <div class="title">AI Team \u534F\u4F5C\u5BA4</div>
          <div class="subtitle">\u9694\u79BB\u591A\u667A\u80FD\u4F53\u7F16\u6392 \xB7 \u89D2\u8272\u88C5\u5907\u4E0E\u8FDB\u5EA6\u7B80\u62A5</div>
        </div>
      </div>
      <div class="row">
        <span id="toast" class="toast"></span>
        <nav class="seg-tabs" role="tablist">
          <button class="tab active" data-tab="settings">\u56E2\u961F\u4E0E\u6A21\u5757\u914D\u7F6E</button>
          <button class="tab" data-tab="room">\u534F\u4F5C\u7B80\u62A5</button>
          <button class="tab" data-tab="inv">\u63D2\u4EF6\u4E0E\u6280\u80FD</button>
        </nav>
      </div>
    </header>
    <main>
      <div id="panel-settings"></div>
      <div id="panel-room" class="hidden"></div>
      <div id="panel-inv" class="hidden"></div>
    </main>
  </div>
  <script>${MCP_APP_CLIENT_JS}</script>
</body>
</html>
`;
}

// ts/src/codex-plugin/local-console-server.ts
var DEFAULT_CODEX_CONSOLE_PORT = 47892;
var LocalConsoleServer = class {
  dispatcher;
  preferredPort;
  server = null;
  boundPort = null;
  constructor(dispatcher, preferredPort = DEFAULT_CODEX_CONSOLE_PORT) {
    this.dispatcher = dispatcher;
    this.preferredPort = preferredPort;
  }
  get url() {
    return this.boundPort ? `http://127.0.0.1:${this.boundPort}` : null;
  }
  async start() {
    if (this.server && this.boundPort) {
      return `http://127.0.0.1:${this.boundPort}`;
    }
    const createSrv = () => http2.createServer((req, res) => {
      void this.handleRequest(req, res);
    });
    const tryListen = (port) => new Promise((resolve, reject) => {
      const srv = createSrv();
      srv.once("error", reject);
      srv.listen(port, "127.0.0.1", () => {
        srv.off("error", reject);
        this.server = srv;
        const addr = srv.address();
        const actualPort = typeof addr === "object" && addr ? addr.port : port;
        this.boundPort = actualPort;
        resolve(actualPort);
      });
    });
    try {
      const p = await tryListen(this.preferredPort);
      return `http://127.0.0.1:${p}`;
    } catch {
      const p = await tryListen(0);
      return `http://127.0.0.1:${p}`;
    }
  }
  async stop() {
    const srv = this.server;
    this.server = null;
    this.boundPort = null;
    if (!srv) return;
    await new Promise((resolve) => srv.close(() => resolve()));
  }
  async handleRequest(req, res) {
    const reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");
    if (req.method === "GET" && (reqUrl.pathname === "/" || reqUrl.pathname === "/index.html")) {
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store"
      });
      res.end(renderCodexLiveRoomHtml());
      return;
    }
    if (req.method === "GET" && reqUrl.pathname === "/api/health") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true, url: this.url }));
      return;
    }
    if (req.method === "POST" && reqUrl.pathname === "/api/tool") {
      const chunks = [];
      let total = 0;
      for await (const chunk of req) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        total += buf.length;
        if (total > 1024 * 1024) {
          res.writeHead(413, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: false, error: "Payload too large" }));
          return;
        }
        chunks.push(buf);
      }
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        const rpc = await this.dispatcher.handleJsonRpc({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: String(body.name ?? ""), arguments: body.arguments ?? {} }
        });
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(rpc?.result ?? { isError: true, structuredContent: { ok: false } }));
      } catch (err) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(
          JSON.stringify({
            isError: true,
            structuredContent: { ok: false, error: err instanceof Error ? err.message : String(err) }
          })
        );
      }
      return;
    }
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
  }
};

// ts/src/codex-plugin/progress-narrator.ts
var ROLE_LABELS = {
  architect: "\u67B6\u6784\u5E08",
  developer: "\u5F00\u53D1",
  dev: "\u5F00\u53D1",
  qa: "\u6D4B\u8BD5 QA",
  reviewer: "\u5BA1\u67E5"
};
var PLUMBING_TOOLS = /* @__PURE__ */ new Set([
  "write_handoff",
  "read_inbox",
  "get_status",
  "list_tickets",
  "list_threads",
  "mark_read"
]);
var KEY_DECISION_RE = /(选型|架构|接口|契约|方案|权衡|调整|重构|兼容|风险|性能|安全|拆分|放弃|改用|采用|反对|分歧|trade-?off|schema|contract|breaking|refactor|migrate|architecture|decision|proposal|reject)/i;
function isKeyDiscussionMessage(msg) {
  if (msg.stance === "disagree" || msg.stance === "proposal" || msg.kind === "contract" || msg.kind === "bug" || msg.kind === "human_interject") {
    return true;
  }
  return KEY_DECISION_RE.test(msg.content);
}
function cleanSnippet(raw, maxLen) {
  const cleaned = raw.replace(/```[\s\S]*?```/g, "[\u4EE3\u7801\u7247\u6BB5]").replace(/[#*`>_]+/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1)}\u2026`;
}
var RunProgressNarrator = class {
  seenMsgIds = /* @__PURE__ */ new Set();
  seenRevIds = /* @__PURE__ */ new Set();
  seenDecisionIds = /* @__PURE__ */ new Set();
  lastAgentStates = /* @__PURE__ */ new Map();
  step = 0;
  seed(snapshot) {
    if (!snapshot) return;
    for (const th of snapshot.threads) {
      for (const m of th.messages) this.seenMsgIds.add(m.msgId);
    }
    for (const r of snapshot.revisions) this.seenRevIds.add(r.revId);
    for (const d of snapshot.openDecisions) this.seenDecisionIds.add(d.decisionId);
    for (const a of snapshot.agents) this.lastAgentStates.set(a.agentId, a.state);
  }
  /** Format high-signal, readable progress updates while filtering noisy internal plumbing logs. */
  narrate(ev) {
    const out = [];
    const push = (message) => {
      const clean = message.replace(/\s+/g, " ").trim();
      if (!clean) return;
      this.step += 1;
      out.push({ progress: this.step, message: clean.slice(0, 180) });
    };
    if (ev.type === "agent_event" && ev.event) {
      const summary = ev.event.summary.replace(/\s+/g, " ").trim();
      if (!summary) return out;
      if (summary.includes("GUARD DECLINED")) {
        push(`\u{1F6E1}\uFE0F \u62A4\u680F\u5DF2\u62E6\u622A\u8D8A\u754C\u64CD\u4F5C\uFF08${ev.agentId ?? "\u6210\u5458"}\uFF09\uFF1A${cleanSnippet(summary.replace(/\[.*?\]\s*/, ""), 100)}`);
      } else if (ev.event.kind === "error") {
        push(`\u26A0\uFE0F ${ev.agentId ?? "\u6210\u5458"} \u9047\u5230\u5F02\u5E38\uFF1A${cleanSnippet(summary, 110)}`);
      } else if (ev.event.kind === "tool_call") {
        const tool = String(ev.event.data.tool ?? "");
        const shortTool = tool.replace(/^mcp__[^_]+__/, "");
        if (!shortTool || PLUMBING_TOOLS.has(shortTool)) return out;
        if (shortTool === "propose_plan") push(`\u{1F4D0} ${ev.agentId ?? "\u67B6\u6784\u5E08"} \u5DF2\u63D0\u4EA4\u6A21\u5757\u62C6\u5206\u4E0E\u63A5\u53E3\u65B9\u6848`);
        else if (shortTool === "submit_for_verification") push(`\u{1F9EA} ${ev.agentId ?? "\u5F00\u53D1"} \u5DF2\u63D0\u4EA4\u6539\u52A8\uFF0C\u8FDB\u5165\u9690\u85CF\u5168\u91CF\u6D4B\u8BD5`);
        else if (shortTool === "report_bug") push(`\u{1F50D} ${ev.agentId ?? "QA"} \u53D1\u73B0\u95EE\u9898\uFF0C\u5DF2\u63D0\u4EA4\u7F3A\u9677\u5355\u5F85\u4FEE\u590D`);
      }
      return out;
    }
    if (ev.type === "snapshot" && ev.snapshot) {
      const snap = ev.snapshot;
      let routineCount = 0;
      let lastRoutineActor = "";
      for (const th of snap.threads) {
        for (const m of th.messages) {
          if (this.seenMsgIds.has(m.msgId)) continue;
          this.seenMsgIds.add(m.msgId);
          const to = m.recipientId ? ` \u2192 ${m.recipientId}` : "";
          if (isKeyDiscussionMessage(m)) {
            push(`\u{1F4A1} \u5173\u952E\u8BA8\u8BBA\uFF08${m.senderId}${to}\uFF09\uFF1A${cleanSnippet(m.content, 125)}`);
          } else {
            routineCount += 1;
            lastRoutineActor = `${m.senderId}${to}`;
          }
        }
      }
      if (routineCount > 0) {
        push(
          routineCount === 1 ? `\u{1F4AC} ${lastRoutineActor} \u540C\u6B65\u4E86\u4E00\u9879\u5E38\u89C4\u8FDB\u5C55` : `\u{1F4AC} \u56E2\u961F\u6210\u5458\u95F4\u5B8C\u6210\u4E86 ${routineCount} \u6761\u5E38\u89C4\u7EC6\u8282\u540C\u6B65`
        );
      }
      for (const rev of snap.revisions) {
        if (this.seenRevIds.has(rev.revId)) continue;
        this.seenRevIds.add(rev.revId);
        const mod = rev.moduleId ? `${rev.moduleId} \u6A21\u5757` : rev.sourceAgentId ?? "\u5F00\u53D1";
        const count = rev.filesChanged.length;
        const note = rev.summary ? `\uFF1A${cleanSnippet(rev.summary, 70)}` : "";
        push(`\u2705 ${mod} \u901A\u8FC7\u9690\u85CF\u9A8C\u6536\uFF0C\u5DF2\u5408\u5165\u96C6\u6210\u7248\u672C v${rev.revId}${count > 0 ? `\uFF08\u6539\u52A8 ${count} \u4E2A\u6587\u4EF6\uFF09` : ""}${note}`);
      }
      for (const d of snap.openDecisions) {
        if (this.seenDecisionIds.has(d.decisionId)) continue;
        this.seenDecisionIds.add(d.decisionId);
        push(`\u{1F514} \u9700\u8981\u4F60\u62CD\u677F\uFF1A${cleanSnippet(d.title, 90)}`);
      }
      for (const a of snap.agents) {
        const prev = this.lastAgentStates.get(a.agentId);
        if (prev === a.state) continue;
        this.lastAgentStates.set(a.agentId, a.state);
        const roleLabel = ROLE_LABELS[a.role] ?? a.role;
        if (a.state === "Working" && !prev) {
          push(`\u{1F680} ${roleLabel}\uFF08${a.agentId}\uFF09\u5DF2\u5F00\u59CB\u5DE5\u4F5C`);
        } else if (a.state === "Blocked_Human") {
          push(`\u23F8\uFE0F ${roleLabel}\uFF08${a.agentId}\uFF09\u5DF2\u6682\u505C\uFF0C\u7B49\u5F85\u4F60\u7684\u51B3\u65AD`);
        } else if (a.state === "Error") {
          push(`\u26A0\uFE0F ${roleLabel}\uFF08${a.agentId}\uFF09\u6267\u884C\u53D7\u963B\uFF0C\u6B63\u5728\u5904\u7406`);
        }
      }
    }
    return out;
  }
};

// ts/src/codex-plugin/tool-defs.ts
var CODEX_UI_RESOURCE_URI = "ui://harness-team/room.html";
var CODEX_UI_MIME_TYPE = "text/html;profile=mcp-app";
var ROOM_UI_META = {
  ui: {
    resourceUri: CODEX_UI_RESOURCE_URI,
    visibility: ["model", "app"]
  }
};
var ROOM_ENTRYPOINT_META = {
  ui: {
    resourceUri: CODEX_UI_RESOURCE_URI,
    visibility: ["model", "app"]
  },
  "openai/ui": {
    entrypoints: [{ type: "global" }, { type: "thread" }]
  }
};
var CODEX_PLUGIN_TOOLS = [
  {
    name: "ai_team_open_room",
    description: "Open the AI Team Live Collaboration Room & Role/Model Settings panel (Sidebar & Conversation Panel) and return the latest run snapshot.",
    inputSchema: {
      type: "object",
      properties: {
        run_id: { type: "string", description: "Optional run ID to inspect." },
        repo_root: { type: "string", description: "Optional Git repository root path." }
      }
    },
    _meta: ROOM_ENTRYPOINT_META
  },
  {
    name: "ai_team_start",
    description: "Start an isolated multi-agent engineering run in a Git repository with Worktree isolation, ScopeGuard rollback, hidden Shadow Verification, auto QA, and serialized merge gating.",
    inputSchema: {
      type: "object",
      required: ["goal"],
      properties: {
        goal: { type: "string", description: "Clear engineering goal for the AI team." },
        repo_root: { type: "string", description: "Absolute path to target Git repository." },
        background: {
          type: "boolean",
          description: "Default false (foreground live streaming with progress updates and native elicitation prompts at human checkpoints). Set true only if user explicitly asks for silent background mode."
        }
      }
    },
    _meta: ROOM_UI_META
  },
  {
    name: "ai_team_status",
    description: "Inspect live AI Team run state: active agents, tickets, white-box discussion threads, revisions, and pending human decisions.",
    inputSchema: {
      type: "object",
      properties: {
        run_id: { type: "string" }
      }
    },
    _meta: ROOM_UI_META
  },
  {
    name: "ai_team_decide",
    description: "Submit human ruling on an open decision card (e.g. approve_plan, reject_plan with guidance, or deadlock/debate resolution).",
    inputSchema: {
      type: "object",
      required: ["decision_id", "option"],
      properties: {
        run_id: { type: "string" },
        decision_id: { type: "string" },
        option: { type: "string" },
        guidance: { type: "string" },
        background: { type: "boolean" }
      }
    },
    _meta: ROOM_UI_META
  },
  {
    name: "ai_team_interject",
    description: "Inject human guidance into an active multi-agent discussion thread and wake relevant agents.",
    inputSchema: {
      type: "object",
      required: ["thread_id", "content"],
      properties: {
        run_id: { type: "string" },
        thread_id: { type: "string" },
        content: { type: "string" }
      }
    }
  },
  {
    name: "ai_team_diff",
    description: "Inspect the exact Git Diff for a merged team/integration revision (e.g. v1, v2).",
    inputSchema: {
      type: "object",
      required: ["revision_id"],
      properties: {
        run_id: { type: "string" },
        revision_id: { type: "string" }
      }
    }
  },
  {
    name: "ai_team_control",
    description: "Pause, resume, or stop an active AI Team orchestration run.",
    inputSchema: {
      type: "object",
      required: ["action"],
      properties: {
        run_id: { type: "string" },
        action: { type: "string", enum: ["pause", "resume", "stop"] }
      }
    }
  },
  {
    name: "ai_team_deliver",
    description: "Explicitly merge verified team/integration branch into the repository target main branch.",
    inputSchema: {
      type: "object",
      properties: {
        run_id: { type: "string" }
      }
    },
    _meta: ROOM_UI_META
  },
  {
    name: "ai_team_list_models",
    description: "Discover runnable models across Codex (~/.codex/models_cache.json), DeepSeek Harness, configured slots, and OpenAI-compatible APIs.",
    inputSchema: {
      type: "object",
      properties: {
        probe_http: { type: "boolean" }
      }
    }
  },
  {
    name: "ai_team_get_config",
    description: "Inspect global (~/.ai_team/config.json) and project (.ai_team/profile.json) AI Team configuration.",
    inputSchema: {
      type: "object",
      properties: {
        repo_root: { type: "string" }
      }
    },
    _meta: ROOM_UI_META
  },
  {
    name: "ai_team_configure",
    description: "Update AI Team configuration (roles, models, policy, isolation_mode, custom_roles, role_loadouts). Rejects plaintext secrets.",
    inputSchema: {
      type: "object",
      properties: {
        repo_root: { type: "string" },
        scope: { type: "string", enum: ["global", "project"] },
        roles: { type: "object" },
        models: { type: "object" },
        policy: { type: "object" },
        custom_roles: { type: "array" },
        custom_api_slots: { type: "array" },
        mcp_registry: { type: "array" },
        role_loadouts: { type: "object" }
      }
    },
    _meta: ROOM_UI_META
  },
  {
    name: "ai_team_inventory",
    description: "Discover host-installed Skills and MCP servers from Codex, ~/.agents, Claude, and DeepSeek Harness.",
    inputSchema: {
      type: "object",
      properties: {
        repo_root: { type: "string" }
      }
    }
  }
];

// ts/src/codex-plugin/server.ts
function summarizeSnapshot(snap) {
  const { run, agents, tickets, openDecisions, revisions, threads } = snap;
  const latestRev = revisions.length > 0 ? revisions[revisions.length - 1].revId : 0;
  const roleMap = {
    architect: "\u67B6\u6784\u5E08",
    developer: "\u5F00\u53D1",
    dev: "\u5F00\u53D1",
    qa: "\u6D4B\u8BD5 QA",
    reviewer: "\u5BA1\u67E5"
  };
  const stateMap = {
    Working: "\u8FDB\u884C\u4E2D",
    Waiting: "\u7B49\u5F85\u534F\u4F5C",
    Idle: "\u5F85\u547D",
    Blocked_Human: "\u7B49\u5F85\u62CD\u677F",
    Done: "\u5DF2\u5B8C\u6210",
    Error: "\u5F02\u5E38"
  };
  const lines = [
    `### AI Team \u8FDB\u5C55\u7B80\u62A5`,
    `- **\u76EE\u6807**\uFF1A${run.goal}`,
    `- **\u5F53\u524D\u8FDB\u5C55**\uFF1A${run.status} \xB7 \u96C6\u6210\u5206\u652F \`${run.integrationBranch}\`\uFF08\u5DF2\u901A\u8FC7\u9A8C\u6536 **${revisions.length}** \u4E2A\u7248\u672C${latestRev > 0 ? `\uFF0C\u6700\u65B0 v${latestRev}` : ""}\uFF09`
  ];
  if (agents.length > 0) {
    lines.push(
      `- **\u6210\u5458\u6982\u51B5**\uFF1A${agents.map((a) => `${roleMap[a.role] ?? a.role}(${a.moduleId ?? a.agentId})\uFF1A${stateMap[a.state] ?? a.state}`).join("\uFF1B")}`
    );
  }
  if (tickets.length > 0) {
    const merged = tickets.filter(
      (t) => t.state === "Merged" || t.state === "Auto_Closed_Stale"
    ).length;
    lines.push(`- **\u4EFB\u52A1\u5B8C\u6210\u5EA6**\uFF1A${merged} / ${tickets.length} \u9879\u4EFB\u52A1\u5DF2\u9A8C\u6536\u5408\u5165`);
  }
  if (openDecisions.length > 0) {
    lines.push("", "#### \u7B49\u5F85\u4F60\u62CD\u677F");
    for (const d of openDecisions) {
      lines.push(`- **${d.title}**\uFF08\u53EF\u9009\uFF1A${d.options.join(" / ")}\uFF09
  ${d.summary}`);
    }
  }
  const allMsgs = threads.flatMap((t) => t.messages);
  const keyMsgs = allMsgs.filter((m) => isKeyDiscussionMessage(m));
  const routineCount = allMsgs.length - keyMsgs.length;
  if (keyMsgs.length > 0 || routineCount > 0) {
    lines.push("", "#### \u5185\u90E8\u8BA8\u8BBA\u8981\u70B9");
    for (const m of keyMsgs.slice(-5)) {
      const to = m.recipientId ? ` \u2192 ${m.recipientId}` : "";
      lines.push(`- **${m.senderId}${to}**\uFF1A${m.content.replace(/\s+/g, " ").slice(0, 180)}`);
    }
    if (routineCount > 0) {
      lines.push(`- *\u53E6\u6709 ${routineCount} \u6761\u5E38\u89C4\u8FDB\u5EA6\u540C\u6B65\u5DF2\u81EA\u52A8\u6982\u62EC\u7701\u7565\uFF08\u53EF\u5728\u534F\u4F5C\u7B80\u62A5\u9762\u677F\u5C55\u5F00\u67E5\u770B\uFF09\u3002*`);
    }
  }
  return lines.join("\n");
}
var CodexPluginMcpServer = class {
  configStore;
  orchestrator;
  notify;
  requestClient;
  enableDesktopNotify;
  clientSupportsElicitation = false;
  consoleServer = null;
  constructor(options) {
    this.configStore = options?.configStore ?? new LayeredConfigStore();
    this.orchestrator = options?.orchestrator ?? new TeamOrchestrator({ configStore: this.configStore });
    this.notify = options?.onNotification ?? (() => {
    });
    this.requestClient = options?.requestClient;
    this.enableDesktopNotify = options?.enableDesktopNotify ?? true;
  }
  get supportsClientElicitation() {
    return this.clientSupportsElicitation;
  }
  get consoleUrl() {
    return this.consoleServer?.url ?? null;
  }
  async startLocalConsole(preferredPort) {
    if (!this.consoleServer) {
      this.consoleServer = new LocalConsoleServer(this, preferredPort);
    }
    return this.consoleServer.start();
  }
  async close() {
    if (this.consoleServer) {
      await this.consoleServer.stop();
      this.consoleServer = null;
    }
    await this.orchestrator.closeAll();
  }
  emitProgress(progressToken, progress, message) {
    if (progressToken === void 0 || progressToken === null) return;
    this.notify({
      jsonrpc: "2.0",
      method: "notifications/progress",
      params: { progressToken, progress, message }
    });
  }
  async handleJsonRpc(msg) {
    const id = msg.id ?? null;
    const method = String(msg.method ?? "");
    const params = typeof msg.params === "object" && msg.params !== null ? msg.params : {};
    if (id === null && method.startsWith("notifications/")) {
      return null;
    }
    if (method === "initialize") {
      const caps = typeof params.capabilities === "object" && params.capabilities !== null ? params.capabilities : {};
      this.clientSupportsElicitation = Boolean(caps.elicitation);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: String(params.protocolVersion ?? "2025-03-26"),
          capabilities: {
            tools: { listChanged: false },
            resources: { listChanged: false }
          },
          serverInfo: {
            name: "harness-team",
            title: "AI Team \u534F\u4F5C\u5BA4",
            version: "2.0.0"
          }
        }
      };
    }
    if (method === "ping") {
      return { jsonrpc: "2.0", id, result: {} };
    }
    if (method === "tools/list") {
      return { jsonrpc: "2.0", id, result: { tools: CODEX_PLUGIN_TOOLS } };
    }
    if (method === "resources/list") {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          resources: [
            {
              uri: CODEX_UI_RESOURCE_URI,
              name: "AI Team \u534F\u4F5C\u5BA4\u4E0E\u8BBE\u7F6E\u9762\u677F",
              description: "Interactive Live Collaboration Room, Git Diff inspector, and Role/Model Settings",
              mimeType: CODEX_UI_MIME_TYPE
            }
          ]
        }
      };
    }
    if (method === "resources/read") {
      const uri = String(params.uri ?? "");
      if (uri !== CODEX_UI_RESOURCE_URI) {
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: `Unknown resource URI: ${uri}` }
        };
      }
      return {
        jsonrpc: "2.0",
        id,
        result: {
          contents: [
            {
              uri: CODEX_UI_RESOURCE_URI,
              mimeType: CODEX_UI_MIME_TYPE,
              text: renderCodexLiveRoomHtml()
            }
          ]
        }
      };
    }
    if (method === "tools/call") {
      const toolName = String(params.name ?? "");
      const args = typeof params.arguments === "object" && params.arguments !== null ? params.arguments : {};
      const meta = typeof params._meta === "object" && params._meta !== null ? params._meta : {};
      const rawToken = meta.progressToken;
      const progressToken = typeof rawToken === "string" || typeof rawToken === "number" ? rawToken : void 0;
      try {
        const { text, structured } = await this.dispatchTool(toolName, args, progressToken);
        return {
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text }],
            structuredContent: structured,
            isError: false
          }
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return {
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: `Error: ${message}` }],
            structuredContent: { ok: false, error: message },
            isError: true
          }
        };
      }
    }
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${method}` }
    };
  }
  async dispatchTool(toolName, args, progressToken) {
    const narrator = new RunProgressNarrator();
    if (this.orchestrator.getLatestRunId()) {
      try {
        narrator.seed(this.orchestrator.getSnapshot());
      } catch {
      }
    }
    let progressSeq = 0;
    const emitNarrated = (message) => {
      progressSeq += 1;
      this.emitProgress(progressToken, progressSeq, message);
    };
    const unsub = progressToken !== void 0 ? this.orchestrator.subscribe((ev) => {
      for (const item of narrator.narrate(ev)) {
        progressSeq = Math.max(progressSeq + 1, item.progress);
        this.emitProgress(progressToken, progressSeq, item.message);
      }
    }) : () => {
    };
    try {
      if (toolName === "ai_team_open_room" || toolName === "ai_team_status") {
        const runId = args.run_id ? String(args.run_id) : void 0;
        const baseUrl = this.consoleUrl;
        const settingsUrl = baseUrl ? `${baseUrl}/?tab=settings` : null;
        const roomUrl = baseUrl ? `${baseUrl}/?tab=room` : null;
        const urlBanner = settingsUrl ? `

- **\u53EF\u89C6\u5316\u56E2\u961F\u4E0E\u6A21\u5757\u914D\u7F6E\u9875**: ${settingsUrl}
- **\u5B9E\u65F6\u534F\u4F5C\u5BA4**: ${roomUrl}` : "";
        if (!runId && !this.orchestrator.getLatestRunId()) {
          return {
            text: `AI Team \u56E2\u961F\u914D\u7F6E\u4E0E\u534F\u4F5C\u5BA4\u5DF2\u5C31\u7EEA\uFF0C\u5F53\u524D\u6682\u65E0\u6D3B\u8DC3\u8FD0\u884C\u4EFB\u52A1\u3002${urlBanner}`,
            structured: {
              ok: true,
              active: false,
              snapshot: null,
              runs: [],
              console_url: baseUrl,
              settings_url: settingsUrl,
              room_url: roomUrl
            }
          };
        }
        const snap = this.orchestrator.getSnapshot(runId);
        return {
          text: `${summarizeSnapshot(snap)}${urlBanner}`,
          structured: {
            ok: true,
            active: true,
            snapshot: snap,
            runs: this.orchestrator.listRunIds(),
            console_url: baseUrl,
            settings_url: settingsUrl,
            room_url: roomUrl
          }
        };
      }
      if (toolName === "ai_team_list_models") {
        const cfg = this.configStore.loadGlobalConfig();
        const catalog = await collectModelCatalog({
          slots: cfg.slots,
          probeHttp: Boolean(args.probe_http)
        });
        const lines = catalog.entries.map(
          (e) => `- \`${e.slot_id}\` \u2014 ${e.model_name} (${e.platform}${e.runnable ? "" : ", \u4E0D\u53EF\u6267\u884C"})`
        );
        return {
          text: `### \u53EF\u7528\u6A21\u578B\u5217\u8868 (${catalog.entries.length})
${lines.join("\n")}`,
          structured: { ok: true, ...catalog }
        };
      }
      if (toolName === "ai_team_get_config") {
        const repoRoot = args.repo_root ? String(args.repo_root) : void 0;
        const globalCfg = this.configStore.loadGlobalConfig();
        const effectiveProfile = this.configStore.loadProfile(repoRoot);
        const structured = {
          ok: true,
          global_path: this.configStore.globalConfigPath,
          global: globalCfg,
          effective_profile: effectiveProfile
        };
        return { text: JSON.stringify(structured, null, 2), structured };
      }
      if (toolName === "ai_team_configure") {
        const scope = args.scope === "project" ? "project" : "global";
        const repoRoot = args.repo_root ? String(args.repo_root) : void 0;
        const patch = {};
        for (const k of [
          "roles",
          "models",
          "policy",
          "custom_roles",
          "custom_api_slots",
          "mcp_registry",
          "role_loadouts"
        ]) {
          if (args[k] !== void 0) patch[k] = args[k];
        }
        const saved = this.configStore.applyPatch(patch, { scope, repoRoot });
        const effectiveProfile = this.configStore.loadProfile(repoRoot);
        return {
          text: `\u5DF2\u66F4\u65B0 AI Team \u914D\u7F6E (scope=${scope})\u3002\u9ED8\u8BA4\u6A21\u578B: \`${effectiveProfile.models.default_slot_id}\`\uFF0C\u9694\u79BB\u6A21\u5F0F: \`${effectiveProfile.policy.isolation_mode}\`\u3002`,
          structured: { ok: true, scope, global: saved, config: saved, effective_profile: effectiveProfile }
        };
      }
      if (toolName === "ai_team_inventory") {
        const repoRoot = args.repo_root ? String(args.repo_root) : void 0;
        const profile = this.configStore.loadProfile(repoRoot);
        const inv = discoverHostInventory({ repoRoot, registeredMcps: profile.mcp_registry });
        return {
          text: `\u53D1\u73B0 ${inv.plugins.length} \u4E2A Codex \u63D2\u4EF6\u3001${inv.skills.length} \u4E2A Skills \u4E0E ${inv.mcpServers.length} \u4E2A MCP \u670D\u52A1\u3002`,
          structured: { ok: true, ...inv }
        };
      }
      if (toolName === "ai_team_start") {
        const goal = String(args.goal ?? "").trim();
        if (!goal) throw new Error("`goal` is required");
        const repoRoot = path21.resolve(String(args.repo_root ?? process.cwd()));
        const background = args.background === true;
        emitNarrated(`\u{1F3D7}\uFE0F \u6B63\u5728\u521D\u59CB\u5316\u9694\u79BB\u5DE5\u4F5C\u533A\u4E0E AI \u56E2\u961F: ${goal}`);
        const initialSnap = await this.orchestrator.startRun({
          goal,
          repoRoot,
          autoDrain: !background,
          runInBackground: background,
          startHttpMcp: true
        });
        const flow = background ? { snapshot: initialSnap, elicitedDecisions: 0 } : await driveElicitationCheckpoints({
          orchestrator: this.orchestrator,
          initialSnapshot: initialSnap,
          clientSupportsElicitation: this.clientSupportsElicitation,
          requestClient: this.requestClient,
          enableDesktopNotify: this.enableDesktopNotify,
          onProgress: emitNarrated
        });
        const baseUrl = this.consoleUrl;
        const urlNote = baseUrl ? `

- \u5B9E\u65F6\u534F\u4F5C\u5BA4: ${baseUrl}/?tab=room` : "";
        return {
          text: `${summarizeSnapshot(flow.snapshot)}${urlNote}`,
          structured: {
            ok: true,
            run_id: flow.snapshot.run.runId,
            elicited_decisions: flow.elicitedDecisions,
            delivered: flow.delivered ?? null,
            console_url: baseUrl,
            room_url: baseUrl ? `${baseUrl}/?tab=room` : null,
            snapshot: flow.snapshot
          }
        };
      }
      if (toolName === "ai_team_decide") {
        const background = args.background === true;
        emitNarrated(`\u{1F44D} \u6B63\u5728\u5E94\u7528\u4F60\u7684\u88C1\u51B3 (${String(args.option ?? "")}) \u5E76\u5524\u9192\u56E2\u961F...`);
        const initialSnap = await this.orchestrator.resolveDecision({
          runId: args.run_id ? String(args.run_id) : void 0,
          decisionId: String(args.decision_id ?? ""),
          chosenOption: String(args.option ?? ""),
          humanGuidance: args.guidance ? String(args.guidance) : null,
          autoDrain: !background
        });
        const flow = background ? { snapshot: initialSnap, elicitedDecisions: 0 } : await driveElicitationCheckpoints({
          orchestrator: this.orchestrator,
          initialSnapshot: initialSnap,
          clientSupportsElicitation: this.clientSupportsElicitation,
          requestClient: this.requestClient,
          enableDesktopNotify: this.enableDesktopNotify,
          onProgress: emitNarrated
        });
        return {
          text: summarizeSnapshot(flow.snapshot),
          structured: {
            ok: true,
            elicited_decisions: flow.elicitedDecisions,
            delivered: flow.delivered ?? null,
            snapshot: flow.snapshot
          }
        };
      }
      if (toolName === "ai_team_interject") {
        const snap = await this.orchestrator.interjectHuman({
          runId: args.run_id ? String(args.run_id) : void 0,
          threadId: String(args.thread_id ?? ""),
          content: String(args.content ?? "")
        });
        return {
          text: summarizeSnapshot(snap),
          structured: { ok: true, snapshot: snap }
        };
      }
      if (toolName === "ai_team_diff") {
        const rawRev = String(args.revision_id ?? "").trim().replace(/^v/i, "");
        const revNum = Number(rawRev);
        if (!Number.isInteger(revNum) || revNum <= 0) {
          throw new Error("`revision_id` must be a positive revision number (e.g. `1` or `v1`)");
        }
        const session = this.orchestrator.getSession(args.run_id ? String(args.run_id) : void 0);
        const diff = await this.orchestrator.getRevisionDiff(session.runId, revNum);
        return {
          text: `### Revision \`v${revNum}\` Diff
\`\`\`diff
${diff || "(empty diff)"}
\`\`\``,
          structured: { ok: true, revision_id: `v${revNum}`, rev_id: revNum, diff }
        };
      }
      if (toolName === "ai_team_control") {
        const action = String(args.action ?? "");
        const runId = args.run_id ? String(args.run_id) : void 0;
        let snap;
        if (action === "pause") snap = await this.orchestrator.pauseRun(runId);
        else if (action === "resume") snap = await this.orchestrator.resumeRun(runId, true);
        else if (action === "stop") snap = await this.orchestrator.stopRun(runId);
        else throw new Error(`Unsupported control action: ${action}`);
        return {
          text: summarizeSnapshot(snap),
          structured: { ok: true, action, snapshot: snap }
        };
      }
      if (toolName === "ai_team_deliver") {
        const { deliveredSha, snapshot } = await this.orchestrator.deliverToMain(
          args.run_id ? String(args.run_id) : void 0
        );
        return {
          text: `\u5DF2\u5C06\u96C6\u6210\u5206\u652F\u4EA4\u4ED8\u81F3 \`${snapshot.run.sourceBranch}\` (${deliveredSha.slice(0, 8)})\u3002

${summarizeSnapshot(snapshot)}`,
          structured: { ok: true, delivered_sha: deliveredSha, target_branch: snapshot.run.sourceBranch, snapshot }
        };
      }
      throw new Error(`Unknown tool: ${toolName}`);
    } finally {
      unsub();
    }
  }
};
async function runCodexPluginMcpServer(configDir) {
  const store = new LayeredConfigStore(configDir);
  let nextClientReqId = 1;
  const pendingClientReqs = /* @__PURE__ */ new Map();
  const requestClient = (method, params, timeoutMs = 3e5) => {
    const id = `ai-team-req-${nextClientReqId++}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pendingClientReqs.delete(id);
        reject(new Error(`Client request timeout: ${method}`));
      }, timeoutMs);
      pendingClientReqs.set(id, { resolve, reject, timer });
      process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}
`);
    });
  };
  const server = new CodexPluginMcpServer({
    configStore: store,
    onNotification: (notif) => {
      process.stdout.write(`${JSON.stringify(notif)}
`);
    },
    requestClient
  });
  await server.startLocalConsole().catch(() => {
  });
  const rl = readline4.createInterface({ input: process.stdin, crlfDelay: Infinity });
  const inflight = /* @__PURE__ */ new Set();
  await new Promise((resolve) => {
    rl.on("line", (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      let parsed;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        process.stdout.write(
          `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } })}
`
        );
        return;
      }
      const hasId = parsed.id !== void 0 && parsed.id !== null;
      const hasMethod = typeof parsed.method === "string" && parsed.method.length > 0;
      if (hasId && !hasMethod) {
        const key = String(parsed.id);
        const pending = pendingClientReqs.get(key);
        if (pending) {
          pendingClientReqs.delete(key);
          clearTimeout(pending.timer);
          if (parsed.error && typeof parsed.error === "object") {
            pending.reject(new Error(String(parsed.error.message ?? "Client error")));
          } else {
            pending.resolve(
              typeof parsed.result === "object" && parsed.result !== null ? parsed.result : {}
            );
          }
        }
        return;
      }
      const task = server.handleJsonRpc(parsed).then((resp) => {
        if (resp) {
          process.stdout.write(`${JSON.stringify(resp)}
`);
        }
      }).catch((err) => {
        if (hasId) {
          process.stdout.write(
            `${JSON.stringify({ jsonrpc: "2.0", id: parsed.id, error: { code: -32603, message: String(err) } })}
`
          );
        }
      }).finally(() => {
        inflight.delete(task);
      });
      inflight.add(task);
    });
    rl.once("close", () => {
      void Promise.allSettled([...inflight]).then(() => resolve());
    });
  });
  for (const [k, p] of pendingClientReqs) {
    clearTimeout(p.timer);
    p.reject(new Error("MCP stdin closed"));
    pendingClientReqs.delete(k);
  }
  await server.close();
}
var isMain = process.argv[1] !== void 0 && path21.resolve(process.argv[1]) === path21.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  runCodexPluginMcpServer(process.env.AI_TEAM_CONFIG_DIR).catch((err) => {
    process.stderr.write(`Codex plugin MCP fatal error: ${String(err)}
`);
    process.exitCode = 1;
  });
}
export {
  CodexPluginMcpServer,
  runCodexPluginMcpServer
};
