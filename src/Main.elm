module Main exposing (main)

import Browser
import Html exposing (Html, a, article, button, caption, code, details, div, fieldset, footer, form, h1, h2, header, input, label, legend, main_, nav, option, p, pre, progress, section, select, small, summary, table, tbody, td, text, textarea, th, thead, tr)
import Html.Attributes exposing (attribute, class, disabled, for, href, id, name, required, rows, scope, type_, value)
import Html.Events exposing (onClick)


type Msg
    = Increment
    | Reset


main : Program () Int Msg
main =
    Browser.sandbox { init = 0, update = update, view = view }


update : Msg -> Int -> Int
update msg count =
    case msg of
        Increment ->
            count + 1

        Reset ->
            0


view : Int -> Html Msg
view count =
    div [ class "chic-page" ]
        [ header []
            [ a [ href "#" ] [ text "Chic CSS" ]
            , nav [ attribute "aria-label" "Main navigation" ]
                [ a [ href "./", attribute "aria-current" "page" ] [ text "Playground" ]
                , text " / "
                , a [ href "./markdown.html" ] [ text "Markdown" ]
                , text " / "
                , a [ href "./variants.html" ] [ text "Variants" ]
                ]
            , small [] [ text "A work in progress / 001" ]
            ]
        , main_ []
            [ div [ class "chic-intro" ]
                [ small [] [ text "LESS MACHINERY. MORE EXPRESSION." ]
                , h1 [] [ text "Let the browser do its thing." ]
                , p [] [ text "Semantic HTML. Expressive CSS. A little Elm where it matters. Four CSS references, one small starting point." ]
                ]
            , section [ class "chic-grid", attribute "aria-label" "The playground" ]
                [ article [ class "chic-card" ]
                    [ small [] [ text "01 / INTERACTION" ]
                    , h2 [] [ text "A little state" ]
                    , p [] [ text "Elm handles the interaction. CSS handles the rest." ]
                    , p [ id "count", attribute "role" "status" ]
                        [ text ("Button presses: " ++ String.fromInt count) ]
                    , div [ class "chic-cluster" ]
                        [ button [ onClick Increment ] [ text "Add one" ]
                        , button [ class "chic-outline", onClick Reset ] [ text "Reset" ]
                        , button [ disabled True ] [ text "Disabled" ]
                        ]
                    ]
                , article [ class "chic-card" ]
                    [ small [] [ text "02 / NATIVE BY DEFAULT" ]
                    , h2 [] [ text "Already built in" ]
                    , p [] [ text "Some interactions need no application code at all." ]
                    , details []
                        [ summary [] [ text "Start with the platform" ]
                        , p [] [ text "This disclosure is native HTML. Its keyboard behavior and open state need no Elm messages or JavaScript." ]
                        ]
                    , p [] [ text "The same stylesheet also styles the plain HTML preview shown when JavaScript is disabled." ]
                    , pre [ attribute "tabindex" "0", attribute "aria-label" "HTML example" ]
                        [ code [] [ text "<details>\n  <summary>Native HTML</summary>\n  <p>No script required.</p>\n</details>" ] ]
                    ]
                , article [ class "chic-card" ]
                    [ small [] [ text "03 / NATIVE CONTROLS" ]
                    , h2 [] [ text "A form, not a widget" ]
                    , form []
                        [ fieldset []
                            [ legend [] [ text "Try the controls" ]
                            , label [ for "email" ] [ text "Email (required)" ]
                            , input [ id "email", name "email", type_ "email", required True, attribute "aria-describedby" "email-hint" ] []
                            , small [ id "email-hint" ] [ text "Demo only. Nothing is sent. Try an invalid address, then leave the field." ]
                            , label [ for "density" ] [ text "Preferred density" ]
                            , select [ id "density", name "density" ]
                                [ option [ value "comfortable" ] [ text "Comfortable" ]
                                , option [ value "compact" ] [ text "Compact" ]
                                ]
                            , label [ for "notes" ] [ text "Notes" ]
                            , textarea [ id "notes", name "notes", rows 3 ] []
                            , label []
                                [ input [ type_ "checkbox", name "native" ] []
                                , text "Keep browser-native controls"
                                ]
                            , label [ for "spacing" ] [ text "Spacing sample" ]
                            , input [ id "spacing", type_ "range", name "spacing", Html.Attributes.min "0", Html.Attributes.max "10" ] []
                            ]
                        , div [ class "chic-cluster" ]
                            [ button [ type_ "reset" ] [ text "Reset form" ]
                            , button [ type_ "submit", disabled True ] [ text "Submit unavailable" ]
                            ]
                        ]
                    ]
                , article [ class "chic-card" ]
                    [ small [] [ text "04 / SHARED VALUES" ]
                    , h2 [] [ text "Four points of reference" ]
                    , table []
                        [ caption [] [ text "Ingredients in this first CSS pass" ]
                        , thead []
                            [ tr [] [ th [ scope "col" ] [ text "Source" ], th [ scope "col" ] [ text "Contribution" ] ] ]
                        , tbody []
                            [ tr [] [ th [ scope "row" ] [ text "Chota" ], td [] [ text "Restrained controls and typography" ] ]
                            , tr [] [ th [ scope "row" ] [ text "Pico" ], td [] [ text "Semantic elements and forms" ] ]
                            , tr [] [ th [ scope "row" ] [ text "Cirrus" ], td [] [ text "Cards, tables, and progress" ] ]
                            , tr [] [ th [ scope "row" ] [ text "Tachyons" ], td [] [ text "A small, consistent spacing scale" ] ]
                            ]
                        ]
                    , label [ for "sample-progress" ] [ text "Progress sample: 2 of 4" ]
                    , progress [ id "sample-progress", value "2", Html.Attributes.max "4" ] [ text "50%" ]
                    ]
                ]
            ]
        , footer []
            [ small [] [ text "Chic CSS / A playground, not a finished framework." ] ]
        ]
