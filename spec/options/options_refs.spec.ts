import _Ajv from "../ajv"
import Ajv2019 from "../ajv2019"
import Ajv2020 from "../ajv2020"
import type {Options} from "../.."
import chai from "../chai"
const should = chai.should()

describe("referenced schema options", () => {
  describe("ignoreKeywordsWithRef", () => {
    describe("= undefined", () => {
      it("should allow extending $ref with other keywords", () => {
        test({}, true)
      })

      it("should NOT log warning", () => {
        testWarning()
      })
    })

    describe("= true", () => {
      it("should ignore other keywords when $ref is used", () => {
        test({ignoreKeywordsWithRef: true, logger: false}, false)
      })

      it("should log warning when other keywords are used with $ref", () => {
        testWarning({ignoreKeywordsWithRef: true}, /keywords\signored/)
      })
    })

    function test(opts: Options, shouldExtendRef: boolean) {
      const ajv = new _Ajv(opts)
      const schema = {
        definitions: {
          int: {type: "integer"},
        },
        type: "number",
        $ref: "#/definitions/int",
        minimum: 10,
      }

      let validate = ajv.compile(schema)
      validate(10).should.equal(true)
      validate(1).should.equal(!shouldExtendRef)

      const schema1 = {
        definitions: {
          int: {type: "integer"},
        },
        type: "object",
        properties: {
          foo: {
            $ref: "#/definitions/int",
            type: "number",
            minimum: 10,
          },
          bar: {
            type: "number",
            allOf: [{$ref: "#/definitions/int"}, {minimum: 10}],
          },
        },
      }

      validate = ajv.compile(schema1)
      validate({foo: 10, bar: 10}).should.equal(true)
      validate({foo: 1, bar: 10}).should.equal(!shouldExtendRef)
      validate({foo: 10, bar: 1}).should.equal(false)
    }

    function testWarning(opts: Options = {}, msgPattern?: RegExp) {
      let oldConsole
      try {
        oldConsole = console.warn
        let consoleMsg
        console.warn = function (...args: any[]) {
          consoleMsg = Array.prototype.join.call(args, " ")
        }

        const ajv = new _Ajv(opts)

        const schema = {
          definitions: {
            int: {type: "integer"},
          },
          type: "number",
          $ref: "#/definitions/int",
          minimum: 10,
        }

        ajv.compile(schema)
        if (msgPattern) consoleMsg.should.match(msgPattern)
        else should.not.exist(consoleMsg)
      } finally {
        console.warn = oldConsole
      }
    }
  })

  describe("strictRefs", () => {
    const schema = {
      definitions: {int: {type: "integer"}},
      $ref: "#/definitions/int",
      type: "integer",
      minimum: 10,
    }

    it("should reject validation siblings when enabled explicitly or by strict", () => {
      for (const opts of [{strictRefs: true}, {strict: true}]) {
        should.throw(() => new _Ajv(opts).compile(schema), /strict mode: \$ref siblings/)
      }
    })

    it("should preserve default behavior and allow an explicit override", () => {
      for (const opts of [{}, {strict: true, strictRefs: false}]) {
        const validate = new _Ajv(opts).compile(schema)
        validate(10).should.equal(true)
        validate(1).should.equal(false)
      }
    })

    it("should log a warning without changing validation", () => {
      const warnings: string[] = []
      const ajv = new _Ajv({
        strictRefs: "log",
        logger: {log() {}, error() {}, warn: (message) => warnings.push(String(message))},
      })
      ajv.compile(schema)(1).should.equal(false)
      warnings.length.should.equal(1)
      warnings[0].should.match(/strict mode: \$ref siblings/)
    })

    it("should permit validation siblings in newer draft classes", () => {
      for (const Ajv of [Ajv2019, Ajv2020]) {
        const ajv = new Ajv({strictRefs: true})
        const validate = ajv.compile({
          $defs: {int: {type: "integer"}},
          $ref: "#/$defs/int",
          type: "integer",
          minimum: 10,
        })
        validate(1).should.equal(false)
      }
    })

    it("should allow definitions, annotations and allOf", () => {
      const ajv = new _Ajv({strictRefs: true})
      ajv
        .compile({
          definitions: {int: {type: "integer"}},
          description: "integer",
          $ref: "#/definitions/int",
        })(1)
        .should.equal(true)
      ajv
        .compile({
          definitions: {int: {type: "integer"}},
          allOf: [{$ref: "#/definitions/int"}, {type: "integer", minimum: 10}],
        })(1)
        .should.equal(false)
    })
  })

  describe("missingRefs", () => {
    it("should throw if ref is missing without this option", () => {
      const ajv = new _Ajv()
      should.throw(() => {
        ajv.compile({$ref: "missing_reference"})
      }, /can't resolve reference missing_reference/)
    })
  })
})
